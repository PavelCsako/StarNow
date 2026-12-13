import { NOT_CONNECTED, friendlyError, supabase } from "@/lib/supabase";

// Managerii Global Records din StarNow (supabase/auth.sql → managers, manager_artists).
// Un manager coordonează mai mulți artiști și se ocupă de fan page-urile lor; un artist are cel mult un manager.
// Managerii din demo sunt fictivi (demo = true, nume inventate, fără poze reale); label-ul adaugă alții din /label/acces.

export type Manager = {
  id: string;
  slug: string;
  name: string;
  /** „Rostul” lui la label, de ex. „Pop internațional”. */
  focus: string | null;
  photo_url: string | null;
  demo: boolean;
  created_at: string;
};

/** Managerul cu artiștii lui (ID-urile din artists). */
export type ManagerWithArtists = Manager & { artist_ids: string[] };

/** Ce primește label-ul de la GET /api/admin/managers: managerii, artiștii lor și contul (dacă are). */
export type ManagerEntry = ManagerWithArtists & {
  account: { id: string; last_sign_in_at: string | null } | null;
};

/** Răspunsul la POST /api/admin/managers/code { managerId }. */
export type ManagerCodeResult = { code: string; manager: string; renewed: boolean };

export const MANAGERS_SQL_MISSING =
  "Lista managerilor nu e pregătită încă. Încearcă din nou în câteva momente.";

/** Eroarea Supabase vine din tabelele sau coloanele de manageri care lipsesc (auth.sql nerulat)? */
export const isManagersSqlMissing = (message: string) => /does not exist|schema cache|relation|manager_id|profiles_role_check/i.test(message);

export const MANAGER_FIELDS = "id, slug, name, focus, photo_url, demo, created_at";

/** Inițialele pentru avatarul managerului: „Ioana Stan” → „IS”. */
export function managerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

/** Managerii cu artiștii lor, citiți direct (sunt publici). sqlMissing = tabelele nu există încă (rulează auth.sql). */
export async function fetchManagers(): Promise<{ managers: ManagerWithArtists[]; sqlMissing: boolean; error: string | null }> {
  if (!supabase) return { managers: [], sqlMissing: false, error: NOT_CONNECTED };
  const [managers, links] = await Promise.all([
    supabase.from("managers").select(MANAGER_FIELDS).order("created_at").order("name"),
    supabase.from("manager_artists").select("manager_id, artist_id"),
  ]);
  const error = managers.error ?? links.error;
  if (error) {
    const sqlMissing = isManagersSqlMissing(error.message);
    return { managers: [], sqlMissing, error: sqlMissing ? null : friendlyError(error.message) };
  }
  const byManager = new Map<string, string[]>();
  for (const link of (links.data ?? []) as { manager_id: string; artist_id: string }[]) {
    byManager.set(link.manager_id, [...(byManager.get(link.manager_id) ?? []), link.artist_id]);
  }
  const list = ((managers.data ?? []) as Manager[]).map((m) => ({ ...m, artist_ids: byManager.get(m.id) ?? [] }));
  return { managers: list, sqlMissing: false, error: null };
}
