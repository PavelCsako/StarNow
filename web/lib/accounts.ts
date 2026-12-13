import { DEMO_NO_ACCESS, DEMO_NO_SAVE, getDemoRole } from "@/lib/demo-role";
import { friendlyError, GENERIC_ERROR, supabase } from "@/lib/supabase";

// Contractul dintre pagina de acces a label-ului și API-ul de conturi (web/app/api/admin/accounts/route.ts).

export type Account = {
  id: string;
  email: string;
  role: "admin" | "manager" | "artist";
  artist_id: string | null;
  /** Doar conturile de manager: managerul (tabela managers) de care e legat contul. */
  manager_id: string | null;
  created_at: string;
  last_sign_in_at: string | null;
};

export const MIN_PASSWORD = 8;

/** Rolurile pentru care label-ul generează cod de acces (managerii: lib/managers.ts → ManagerCodeResult). */
export type CodeRole = "artist" | "manager";

/** Răspunsul la POST /api/admin/accounts { artistId }: codul contului de artist. */
export type CodeResult = { code: string; artist: string; role: "artist"; renewed: boolean };

/** Cere API-ul de admin cu sesiunea curentă (Authorization: Bearer). Aruncă Error cu mesajul serverului. */
export async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  // Contul demo n-are sesiune: schimbările (coduri, manageri, filmări) se opresc aici, cu un mesaj clar.
  if (!session && getDemoRole() && (init.method ?? "GET").toUpperCase() !== "GET") {
    throw new Error(path.startsWith("/api/footage") ? DEMO_NO_SAVE : DEMO_NO_ACCESS);
  }
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
      ...init.headers,
    },
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(body.error ? friendlyError(body.error) : GENERIC_ERROR);
  return body as T;
}
