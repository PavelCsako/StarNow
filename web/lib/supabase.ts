import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEMO_BLOCKED, DEMO_NO_MONTAGE, DEMO_NO_SAVE, DEMO_WRITABLE_TABLES, getDemoRole } from "./demo-role";

// Valorile vin din web/.env.local (vezi web/.env.example). Nu le scrie niciodată direct în cod:
// repo-ul e public. Referințele trebuie să rămână statice (process.env.NEXT_PUBLIC_...),
// ca Next.js să le poată pune în bundle la build.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && key);

const WRITE_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

/** true dacă cererea pleacă cu tokenul unui cont conectat (nu doar cu cheia publică). */
function signedIn(headers: HeadersInit | undefined): boolean {
  const token = new Headers(headers).get("authorization")?.replace(/^Bearer\s+/i, "");
  const payload = token?.split(".")[1];
  if (!payload) return false;
  try {
    const claims = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as { role?: unknown };
    return claims.role === "authenticated";
  } catch {
    return false;
  }
}

/**
 * fetch-ul clientului Supabase. Contul demo (lib/demo-role.ts) n-are sesiune, deci cererile lui pleacă cu cheia publică:
 * aici se opresc scrierile lui în tabelele artistului (clipuri, campanii, montaj, calendar), cu un mesaj clar,
 * ca datele demo să rămână la fel pentru toți. Citirile, Storage-ul și conturile reale trec neatinse.
 */
const demoAwareFetch: typeof fetch = (input, init) => {
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  if (WRITE_METHODS.has(method) && getDemoRole()) {
    const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const table = /\/rest\/v1\/([^/?#]+)/.exec(href)?.[1];
    const headers = init?.headers ?? (input instanceof Request ? input.headers : undefined);
    if (table && table !== "rpc" && !DEMO_WRITABLE_TABLES.has(table) && !signedIn(headers)) {
      const body = { message: table === "jobs" ? DEMO_NO_MONTAGE : DEMO_NO_SAVE, code: DEMO_BLOCKED, details: null, hint: null };
      return Promise.resolve(new Response(JSON.stringify(body), { status: 403, headers: { "Content-Type": "application/json" } }));
    }
  }
  return fetch(input, init);
};

// null când lipsesc cheile, ca paginile să poată arăta un mesaj clar în loc să crape.
export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(url as string, key as string, { global: { fetch: demoAwareFetch } })
  : null;

/** true = vizitatorul e în contul demo, fără un cont real conectat: montajul și upload-urile sunt oprite. */
export async function inDemo(): Promise<boolean> {
  if (!supabase || !getDemoRole()) return false;
  const { data } = await supabase.auth.getSession();
  return !data.session;
}

/** Mesajul arătat în aplicație când lipsește conexiunea la baza de date (fără detalii tehnice). */
export const NOT_CONNECTED = "Aplicația nu e conectată acum. Încearcă din nou în câteva momente.";

/** Mesaj generic pentru erorile tehnice (baza de date, rețea), ca să nu ajungă în interfață texte de debug. */
export const GENERIC_ERROR = "Ceva n-a mers. Încearcă din nou în câteva momente.";

const TECHNICAL =
  /supabase|sql|schema|relation|column|constraint|violates|duplicate key|null value|jwt|pgrst|permission denied|row-level|policy|service_role|env|fetch|network|econn|timeout|bucket|storage|payload|uuid|syntax|invalid input|undefined|[a-z]+_[a-z_]+/i;

/** Lasă mesajele scrise pentru oameni și înlocuiește erorile tehnice cu un text prietenos. */
export function friendlyError(message: string | null | undefined): string {
  if (!message) return GENERIC_ERROR;
  return TECHNICAL.test(message) ? GENERIC_ERROR : message;
}
