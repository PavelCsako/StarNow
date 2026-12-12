import { supabase } from "@/lib/supabase";

// Contractul dintre pagina managerului și API-ul de conturi (web/app/api/admin/accounts/route.ts).

export type Account = {
  id: string;
  email: string;
  role: "admin" | "artist";
  artist_id: string | null;
  created_at: string;
  last_sign_in_at: string | null;
};

export const MIN_PASSWORD = 8;

/** Cere API-ul de admin cu sesiunea curentă (Authorization: Bearer). Aruncă Error cu mesajul serverului. */
export async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
      ...init.headers,
    },
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(body.error ?? `Eroare ${res.status}`);
  return body as T;
}

/** Parolă aleatorie, ușor de dictat: fără caractere care se confundă (0/O, 1/l). */
export function generatePassword(length = 12): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}
