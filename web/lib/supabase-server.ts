import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

// Doar pentru Route Handlers (rulează pe server). Cheia de serviciu ocolește RLS:
// nu importa fișierul ăsta într-o componentă client și nu pune cheia într-o variabilă NEXT_PUBLIC_.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const options = { auth: { persistSession: false, autoRefreshToken: false } };

/** Client cu cheia de serviciu (SUPABASE_SERVICE_ROLE_KEY). null dacă lipsește. */
export function serviceClient(): SupabaseClient | null {
  return url && serviceKey ? createClient(url, serviceKey, options) : null;
}

/** Cheia de serviciu dacă există, altfel cheia publică (tabelele demo sunt deschise). */
export function serverClient(): SupabaseClient | null {
  if (!url) return null;
  const key = serviceKey ?? anonKey;
  return key ? createClient(url, key, options) : null;
}

export const authRequired = process.env.NEXT_PUBLIC_AUTH_REQUIRED === "true";

export type AdminCheck = { ok: true; db: SupabaseClient; user: User } | { ok: false; status: number; error: string };

/** Verifică tokenul din header-ul Authorization și rolul admin din profiles. */
export async function requireAdmin(request: Request): Promise<AdminCheck> {
  const db = serviceClient();
  if (!db) return { ok: false, status: 500, error: "Aplicația nu e conectată acum. Încearcă din nou în câteva momente." };
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return { ok: false, status: 401, error: "Conectează-te cu un cont de admin" };
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return { ok: false, status: 401, error: "Sesiunea a expirat. Conectează-te din nou." };
  const { data: profile } = await db.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  if (profile?.role !== "admin") return { ok: false, status: 403, error: "Doar adminii pot face asta" };
  return { ok: true, db, user: data.user };
}

export function jsonError(status: number, error: string): Response {
  return Response.json({ error }, { status });
}
