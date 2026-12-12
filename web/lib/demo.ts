// ID-urile fixe din supabase/seed.sql: artista demo INNA (Global Records) și campania demo.
// Rândul artistei e și în roster (slug „inna”); datele campaniei, fan page-urile și statisticile sunt fictive.
export const DEMO_ARTIST_ID = "00000000-0000-0000-0000-0000000000a1";
export const DEMO_CAMPAIGN_ID = "00000000-0000-0000-0000-0000000000c1";

// Numele și contul oficial al artistei demo, în textele pentru fan page-uri.
export const DEMO_ARTIST_NAME = "INNA";
export const DEMO_ARTIST_HANDLE = "inna";

// true = paginile care aplică prin QR-ul de demo sunt aprobate automat (plan/hackathon.md → Modul demo).
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
