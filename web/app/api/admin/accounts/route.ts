import { MIN_PASSWORD, type Account } from "@/lib/accounts";
import { jsonError, requireAdmin } from "@/lib/supabase-server";

// Conturile artiștilor, gestionate de admin (manager): listă, creare cu parolă, parolă nouă, ștergere.
// Contul se leagă de artist prin user_metadata.artist_id; triggerul din supabase/auth.sql creează profilul.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

export async function POST(request: Request) {
  const check = await requireAdmin(request);
  if (!check.ok) return jsonError(check.status, check.error);
  const { db } = check;
  const body = (await request.json().catch(() => ({}))) as { artistId?: string; email?: string; password?: string };
  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";
  if (!body.artistId) return jsonError(400, "Alege artistul");
  if (!EMAIL.test(email)) return jsonError(400, "Adresa de email nu e validă");
  if (password.length < MIN_PASSWORD) return jsonError(400, `Parola are nevoie de cel puțin ${MIN_PASSWORD} caractere`);

  const artist = await db.from("artists").select("id, name").eq("id", body.artistId).maybeSingle();
  if (!artist.data) return jsonError(404, "Artistul nu există");

  const created = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // fără email de confirmare: parola o setează managerul
    user_metadata: { artist_id: artist.data.id, artist_name: artist.data.name },
  });
  if (created.error || !created.data.user) {
    const message = created.error?.message ?? "Nu am putut crea contul";
    const exists = /already|registered|exists/i.test(message);
    return jsonError(exists ? 409 : 500, exists ? "Există deja un cont cu adresa asta" : message);
  }
  // Triggerul a creat profilul; ne asigurăm că e legat de artist chiar dacă metadata a lipsit.
  await db.from("profiles").update({ artist_id: artist.data.id }).eq("id", created.data.user.id).eq("role", "artist");
  return Response.json({ id: created.data.user.id, email, artist: artist.data.name }, { status: 201 });
}

export async function PATCH(request: Request) {
  const check = await requireAdmin(request);
  if (!check.ok) return jsonError(check.status, check.error);
  const { db } = check;
  const body = (await request.json().catch(() => ({}))) as { userId?: string; password?: string };
  if (!body.userId) return jsonError(400, "Lipsește contul");
  if ((body.password ?? "").length < MIN_PASSWORD) return jsonError(400, `Parola are nevoie de cel puțin ${MIN_PASSWORD} caractere`);
  const profile = await db.from("profiles").select("role").eq("id", body.userId).maybeSingle();
  if (profile.data?.role !== "artist") return jsonError(403, "Poți schimba parola doar pentru conturile de artist");
  const { error } = await db.auth.admin.updateUserById(body.userId, { password: body.password });
  if (error) return jsonError(500, error.message);
  return Response.json({ ok: true });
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
