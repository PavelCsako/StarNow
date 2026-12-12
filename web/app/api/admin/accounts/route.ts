import type { Account, CodeResult, CodeRole } from "@/lib/accounts";
import { accountSlug, codeEmail, formatCode, newSecret, slugify } from "@/lib/access-code";
import { jsonError, requireAdmin } from "@/lib/supabase-server";

// Conturile cu cod de acces, gestionate de label (admin): listă, cod nou (creare sau reînnoire), ștergere.
// Fiecare artist poate avea un cont de artist (face videoclipurile) și un cont de manager (se ocupă de fan page-uri).
// Contul are emailul intern {slug}@starnow.invalid (managerul: {slug}-mgr@...) și parola = partea secretă a codului.

const ROLE_MISSING =
  "Rolul de manager nu există încă în baza de date. Rulează din nou supabase/auth.sql în Supabase → SQL Editor.";

export async function GET(request: Request) {
  const check = await requireAdmin(request);
  if (!check.ok) return jsonError(check.status, check.error);
  const { db } = check;
  const [profiles, users] = await Promise.all([
    db.from("profiles").select("id, email, role, artist_id, created_at").order("created_at"),
    db.auth.admin.listUsers({ page: 1, perPage: 500 }),
  ]);
  if (profiles.error) return jsonError(500, profiles.error.message);
  const lastSignIn = new Map((users.data?.users ?? []).map((u) => [u.id, u.last_sign_in_at ?? null]));
  const accounts: Account[] = (profiles.data ?? []).map((p) => ({ ...p, last_sign_in_at: lastSignIn.get(p.id) ?? null }));
  return Response.json({ accounts });
}

/** Dă acces: creează contul de artist sau de manager al unui artist, ori îi generează un cod nou (cel vechi nu mai merge). */
export async function POST(request: Request) {
  const check = await requireAdmin(request);
  if (!check.ok) return jsonError(check.status, check.error);
  const { db } = check;
  const body = (await request.json().catch(() => ({}))) as { artistId?: string; role?: string };
  if (!body.artistId) return jsonError(400, "Alege artistul");
  const role: CodeRole = body.role === "manager" ? "manager" : "artist";

  const found = await db.from("artists").select("id, name, slug").eq("id", body.artistId).maybeSingle();
  const artist = found.data as { id: string; name: string; slug: string | null } | null;
  if (!artist) return jsonError(404, "Artistul nu există");

  // Codul începe cu slug-ul artistului; artiștii fără slug (adăugați de mână) primesc unul din nume.
  let slug = artist.slug;
  if (!slug) {
    slug = slugify(artist.name);
    const taken = await db.from("artists").select("id").eq("slug", slug).neq("id", artist.id).maybeSingle();
    if (taken.data) slug = `${slug}-${newSecret().slice(0, 4).toLowerCase()}`;
    const saved = await db.from("artists").update({ slug }).eq("id", artist.id);
    if (saved.error) return jsonError(500, saved.error.message);
  }

  const login = accountSlug(slug, role);
  const email = codeEmail(login);
  const secret = newSecret();
  // app_metadata îl poate scrie doar serverul (cheia de serviciu), deci trigger-ul din auth.sql are încredere în el.
  const appMetadata = { role, artist_id: artist.id };
  const existing = await db.from("profiles").select("id").eq("artist_id", artist.id).eq("role", role).limit(1).maybeSingle();
  let userId = (existing.data as { id: string } | null)?.id ?? null;
  let createdNow = false;

  if (!userId) {
    const created = await db.auth.admin.createUser({
      email,
      password: secret,
      email_confirm: true,
      app_metadata: appMetadata,
      user_metadata: { artist_name: artist.name },
    });
    if (created.data.user) {
      userId = created.data.user.id;
      createdNow = true;
    } else if (/already|registered|exists/i.test(created.error?.message ?? "")) {
      // Contul intern există deja (de exemplu profilul și-a pierdut legătura cu artistul): îl refolosim.
      const users = await db.auth.admin.listUsers({ page: 1, perPage: 500 });
      userId = users.data?.users.find((u) => u.email === email)?.id ?? null;
    }
    if (!userId) return jsonError(500, created.error?.message ?? "Nu am putut crea contul");
  }

  // Rolul și artistul se scriu explicit (merge și cu trigger-ul vechi). Dacă baza nu știe încă rolul de manager,
  // ștergem contul abia creat: altfel codul ar intra ca artist.
  const linked = await db.from("profiles").update({ email, role, artist_id: artist.id }).eq("id", userId).select("id");
  if (linked.error || !linked.data?.length) {
    if (createdNow) await db.auth.admin.deleteUser(userId);
    const message = linked.error?.message ?? "Contul nu are profil în StarNow";
    return jsonError(500, /check constraint|profiles_role_check/i.test(message) ? ROLE_MISSING : message);
  }

  // Cod nou (și emailul intern, pentru conturile făcute înainte cu email și parolă).
  const updated = await db.auth.admin.updateUserById(userId, {
    email,
    password: secret,
    email_confirm: true,
    app_metadata: appMetadata,
  });
  if (updated.error) return jsonError(500, updated.error.message);

  const result: CodeResult = { code: formatCode(login, secret), artist: artist.name, role, renewed: !createdNow };
  return Response.json(result, { status: createdNow ? 201 : 200 });
}

/** Scoate accesul: șterge contul unui artist sau al unui manager (conturile label-ului rămân). */
export async function DELETE(request: Request) {
  const check = await requireAdmin(request);
  if (!check.ok) return jsonError(check.status, check.error);
  const { db, user } = check;
  const body = (await request.json().catch(() => ({}))) as { userId?: string };
  if (!body.userId) return jsonError(400, "Lipsește contul");
  if (body.userId === user.id) return jsonError(400, "Nu îți poți șterge propriul cont");
  const profile = await db.from("profiles").select("role").eq("id", body.userId).maybeSingle();
  const role = profile.data?.role;
  if (role !== "artist" && role !== "manager") return jsonError(403, "Poți scoate accesul doar artiștilor și managerilor");
  const { error } = await db.auth.admin.deleteUser(body.userId);
  if (error) return jsonError(500, error.message);
  return Response.json({ ok: true });
}
