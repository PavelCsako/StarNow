import { codeEmail, formatCode, managerAccountSlug, newSecret } from "@/lib/access-code";
import { MANAGERS_SQL_MISSING, isManagersSqlMissing, type ManagerCodeResult } from "@/lib/managers";
import { jsonError, requireAdmin } from "@/lib/supabase-server";

// Codul de acces al unui manager: { managerId } → MGR-{SLUG}-XXXX-XXXX-XXXX.
// Prima dată creează contul (emailul intern mgr-{slug}@starnow.invalid), apoi doar îl înlocuiește (codul vechi nu mai merge).
// Contul e legat de manager (profiles.manager_id), nu de un artist: managerul vede toți artiștii lui (manager_artists).

export async function POST(request: Request) {
  const check = await requireAdmin(request);
  if (!check.ok) return jsonError(check.status, check.error);
  const { db } = check;
  const body = (await request.json().catch(() => ({}))) as { managerId?: string };
  if (!body.managerId) return jsonError(400, "Alege managerul");

  const found = await db.from("managers").select("id, name, slug").eq("id", body.managerId).maybeSingle();
  if (found.error) {
    const missing = isManagersSqlMissing(found.error.message);
    return jsonError(missing ? 409 : 500, missing ? MANAGERS_SQL_MISSING : found.error.message);
  }
  const manager = found.data as { id: string; name: string; slug: string } | null;
  if (!manager) return jsonError(404, "Managerul nu există");

  const login = managerAccountSlug(manager.slug);
  const email = codeEmail(login);
  const secret = newSecret();
  // app_metadata îl scrie doar serverul, deci trigger-ul din auth.sql are încredere în el.
  const appMetadata = { role: "manager", manager_id: manager.id, artist_id: null };
  const existing = await db.from("profiles").select("id").eq("manager_id", manager.id).eq("role", "manager").limit(1).maybeSingle();
  let userId = (existing.data as { id: string } | null)?.id ?? null;
  let createdNow = false;

  if (!userId) {
    const created = await db.auth.admin.createUser({
      email,
      password: secret,
      email_confirm: true,
      app_metadata: appMetadata,
      user_metadata: { manager_name: manager.name },
    });
    if (created.data.user) {
      userId = created.data.user.id;
      createdNow = true;
    } else if (/already|registered|exists/i.test(created.error?.message ?? "")) {
      // Contul intern există deja (profilul și-a pierdut legătura cu managerul): îl refolosim.
      const users = await db.auth.admin.listUsers({ page: 1, perPage: 500 });
      userId = users.data?.users.find((u) => u.email === email)?.id ?? null;
    }
    if (!userId) return jsonError(500, created.error?.message ?? "Nu am putut crea contul");
  }

  // Rolul și managerul se scriu explicit. Dacă baza nu știe încă de manageri, ștergem contul abia creat.
  const linked = await db
    .from("profiles")
    .update({ email, role: "manager", artist_id: null, manager_id: manager.id })
    .eq("id", userId)
    .select("id");
  if (linked.error || !linked.data?.length) {
    if (createdNow) await db.auth.admin.deleteUser(userId);
    const message = linked.error?.message ?? "Contul nu are profil în StarNow";
    return jsonError(500, isManagersSqlMissing(message) ? MANAGERS_SQL_MISSING : message);
  }

  const updated = await db.auth.admin.updateUserById(userId, { email, password: secret, email_confirm: true, app_metadata: appMetadata });
  if (updated.error) return jsonError(500, updated.error.message);

  const result: ManagerCodeResult = { code: formatCode(login, secret), manager: manager.name, renewed: !createdNow };
  return Response.json(result, { status: createdNow ? 201 : 200 });
}
