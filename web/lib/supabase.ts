import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Valorile vin din web/.env.local (vezi web/.env.example). Nu le scrie niciodată direct în cod:
// repo-ul e public. Referințele trebuie să rămână statice (process.env.NEXT_PUBLIC_...),
// ca Next.js să le poată pune în bundle la build.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && key);

// null când lipsesc cheile, ca paginile să poată arăta un mesaj clar în loc să crape.
export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(url as string, key as string)
  : null;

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
