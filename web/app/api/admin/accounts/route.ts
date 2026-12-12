import type { Account } from "@/lib/accounts";
import { codeEmail, formatCode, newSecret, slugify } from "@/lib/access-code";
import { jsonError, requireAdmin } from "@/lib/supabase-server";

// Conturile artiștilor, gestionate de admin (manager): listă, cod de acces (creare sau cod nou), ștergere.
// Contul artistului are emailul intern {slug}@starnow.invalid și parola = partea secretă a codului (lib/access-code.ts).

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

/** Dă acces unui artist: creează contul sau, dacă există, îi generează un cod nou (cel vechi nu mai merge). */
export async function POST(request: Request) {
  const check = await requireAdmin(request);
  if (!check.ok) return jsonError(check.status, check.error);
  const { db } = check;
  const body = (await request.json().catch(() => ({}))) as { artistId?: string };
  if (!body.artistId) return jsonError(400, "Alege artistul");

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

  const email = codeEmail(slug);
  const secret = newSecret();
  const existing = await db.from("profiles").select("id").eq("artist_id", artist.id).eq("role", "artist").limit(1).maybeSingle();
  let userId = (existing.data as { id: string } | null)?.id ?? null;

  if (!userId) {
    const created = await db.auth.admin.createUser({
      email,
      password: secret,
      email_confirm: true,
      user_metadata: { artist_id: artist.id, artist_name: artist.name },
    });
    if (created.data.user) {
      userId = created.data.user.id;
    } else if (/already|registered|exists/i.test(created.error?.message ?? "")) {
      // Contul intern există deja (de exemplu profilul și-a pierdut legătura cu artistul): îl refolosim.
      const users = await db.auth.admin.listUsers({ page: 1, perPage: 500 });
      userId = users.data?.users.find((u) => u.email === email)?.id ?? null;
    }
    if (!userId) return jsonError(500, created.error?.message ?? "Nu am putut crea contul");
  }

  // Cod nou (și emailul intern, pentru conturile făcute înainte cu email și parolă).
  const updated = await db.auth.admin.updateUserById(userId, { email, password: secret, email_confirm: true });
  if (updated.error) return jsonError(500, updated.error.message);
  await db.from("profiles").update({ email, artist_id: artist.id }).eq("id", userId).eq("role", "artist");

  return Response.json(
    { code: formatCode(slug, secret), artist: artist.name, renewed: Boolean(existing.data) },
    { status: existing.data ? 200 : 201 },
  );
}

export async function DELETE(request: Request) {
  const check = await requireAdmin(request);
  if (!check.ok) return jsonError(check.status, check.error);
  const { db, user } = check;
  const body = (await request.json().catch(() => ({}))) as { userId?: string };
  if (!body.userId) return jsonError(400, "Lipsește contul");
  if (body.userId === user.id) return jsonError(400, "Nu îți poți șterge propriul cont");
  const profile = await db.from("profiles").select("role").eq("id", body.userId).maybeSingle();
  if (profile.data?.role !== "artist") return jsonError(403, "Poți scoate accesul doar pentru conturile de artist");
  const { error } = await db.auth.admin.deleteUser(body.userId);
  if (error) return jsonError(500, error.message);
  return Response.json({ ok: true });
}
