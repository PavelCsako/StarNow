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
