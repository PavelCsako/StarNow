import { newSecret, slugify } from "@/lib/access-code";
import { MANAGER_FIELDS, MANAGERS_SQL_MISSING as SQL_MISSING, isManagersSqlMissing as isSqlMissing, type Manager, type ManagerEntry } from "@/lib/managers";
import { jsonError, requireAdmin } from "@/lib/supabase-server";

// Managerii, gestionați de label (admin): listă cu artiștii și contul fiecăruia, manager nou,
// mutarea unui artist la alt manager (sau scos de la manager), ștergerea unui manager (cu tot cu contul lui).
// Citirea e publică (RLS), scrierea trece doar pe aici, cu cheia de serviciu.

const PHOTO_BUCKET = "clips"; // public: poza se vede direct
const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function GET(request: Request) {
  const check = await requireAdmin(request);
  if (!check.ok) return jsonError(check.status, check.error);
  const { db } = check;
  const [managers, links, profiles, users] = await Promise.all([
    db.from("managers").select(MANAGER_FIELDS).order("created_at").order("name"),
    db.from("manager_artists").select("manager_id, artist_id"),
    db.from("profiles").select("id, manager_id").eq("role", "manager").not("manager_id", "is", null),
    db.auth.admin.listUsers({ page: 1, perPage: 500 }),
  ]);
  const error = managers.error ?? links.error ?? profiles.error;
  if (error) return jsonError(isSqlMissing(error.message) ? 409 : 500, isSqlMissing(error.message) ? SQL_MISSING : error.message);

  const lastSignIn = new Map((users.data?.users ?? []).map((u) => [u.id, u.last_sign_in_at ?? null]));
  const account = new Map(
    ((profiles.data ?? []) as { id: string; manager_id: string }[]).map((p) => [p.manager_id, { id: p.id, last_sign_in_at: lastSignIn.get(p.id) ?? null }]),
  );
  const artistIds = new Map<string, string[]>();
  for (const link of (links.data ?? []) as { manager_id: string; artist_id: string }[]) {
    artistIds.set(link.manager_id, [...(artistIds.get(link.manager_id) ?? []), link.artist_id]);
  }
  const entries: ManagerEntry[] = ((managers.data ?? []) as Manager[]).map((m) => ({
    ...m,
    artist_ids: artistIds.get(m.id) ?? [],
    account: account.get(m.id) ?? null,
  }));
  return Response.json({ managers: entries });
}

/**
 * Manager nou: { name, focus?, photo? (data URL jpg/png/webp, max 2 MB), artistIds? }.
 * Poza se urcă în bucket-ul public „clips”, la managers/. Artiștii dați aici trec de la vechiul manager la cel nou.
 */
export async function POST(request: Request) {
  const check = await requireAdmin(request);
  if (!check.ok) return jsonError(check.status, check.error);
  const { db } = check;
  const body = (await request.json().catch(() => ({}))) as { name?: string; focus?: string; photo?: string; artistIds?: string[] };
  const name = body.name?.trim().replace(/\s+/g, " ") ?? "";
  if (name.length < 2) return jsonError(400, "Scrie numele managerului");
  if (name.length > 60) return jsonError(400, "Numele e prea lung");
  const focus = body.focus?.trim().slice(0, 60) || null;

  // Slug unic, din nume (intră în cod: MGR-{SLUG}-…).
  let slug = slugify(name).slice(0, 24).replace(/-+$/, "") || "manager";
  const taken = await db.from("managers").select("id").eq("slug", slug).maybeSingle();
  if (taken.error) return jsonError(isSqlMissing(taken.error.message) ? 409 : 500, isSqlMissing(taken.error.message) ? SQL_MISSING : taken.error.message);
  if (taken.data) slug = `${slug}-${newSecret().slice(0, 3).toLowerCase()}`;

  let photoUrl: string | null = null;
  if (body.photo) {
    const match = body.photo.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return jsonError(400, "Poza trebuie să fie JPG, PNG sau WebP");
    const bytes = Buffer.from(match[2], "base64");
    if (bytes.length > PHOTO_MAX_BYTES) return jsonError(400, "Poza e prea mare (maximum 2 MB)");
    const path = `managers/${slug}-${newSecret().slice(0, 6).toLowerCase()}.${PHOTO_TYPES[match[1]]}`;
    const uploaded = await db.storage.from(PHOTO_BUCKET).upload(path, bytes, { contentType: match[1], upsert: false });
    if (uploaded.error) return jsonError(500, `Poza nu s-a putut urca: ${uploaded.error.message}`);
    photoUrl = db.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
  }

  const created = await db.from("managers").insert({ slug, name, focus, photo_url: photoUrl, demo: false }).select(MANAGER_FIELDS).single();
  if (created.error) return jsonError(500, created.error.message);
  const manager = created.data as Manager;

  const artistIds = [...new Set(body.artistIds ?? [])];
  if (artistIds.length) {
    const moved = await assignArtists(db, manager.id, artistIds);
    if (moved) return jsonError(500, moved);
  }
  const entry: ManagerEntry = { ...manager, artist_ids: artistIds, account: null };
  return Response.json({ manager: entry }, { status: 201 });
}

/** Mută un artist: { artistId, managerId } îl dă managerului (de la oricine îl avea), { artistId, managerId: null } îl scoate. */
export async function PATCH(request: Request) {
  const check = await requireAdmin(request);
  if (!check.ok) return jsonError(check.status, check.error);
  const { db } = check;
  const body = (await request.json().catch(() => ({}))) as { artistId?: string; managerId?: string | null };
  if (!body.artistId) return jsonError(400, "Alege artistul");
  if (body.managerId) {
    const error = await assignArtists(db, body.managerId, [body.artistId]);
    if (error) return jsonError(500, error);
  } else {
    const removed = await db.from("manager_artists").delete().eq("artist_id", body.artistId);
    if (removed.error) return jsonError(500, removed.error.message);
  }
  return Response.json({ ok: true });
}

/** Șterge un manager: contul lui (dacă are) și legăturile cu artiștii; artiștii rămân fără manager. */
export async function DELETE(request: Request) {
  const check = await requireAdmin(request);
  if (!check.ok) return jsonError(check.status, check.error);
  const { db } = check;
  const body = (await request.json().catch(() => ({}))) as { managerId?: string };
  if (!body.managerId) return jsonError(400, "Lipsește managerul");
  const accounts = await db.from("profiles").select("id").eq("manager_id", body.managerId).eq("role", "manager");
  for (const { id } of (accounts.data ?? []) as { id: string }[]) {
    const deleted = await db.auth.admin.deleteUser(id);
    if (deleted.error) return jsonError(500, deleted.error.message);
  }
  const removed = await db.from("managers").delete().eq("id", body.managerId);
  if (removed.error) return jsonError(500, removed.error.message);
  return Response.json({ ok: true });
}

type Db = Extract<Awaited<ReturnType<typeof requireAdmin>>, { ok: true }>["db"];

/** Artiștii trec la managerul dat (un artist are cel mult un manager). Întoarce mesajul de eroare sau null. */
async function assignArtists(db: Db, managerId: string, artistIds: string[]): Promise<string | null> {
  const found = await db.from("managers").select("id").eq("id", managerId).maybeSingle();
  if (!found.data) return "Managerul nu există";
  const cleared = await db.from("manager_artists").delete().in("artist_id", artistIds);
  if (cleared.error) return cleared.error.message;
  const inserted = await db.from("manager_artists").insert(artistIds.map((artist_id) => ({ manager_id: managerId, artist_id })));
  return inserted.error?.message ?? null;
}
