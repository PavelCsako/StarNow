// ID-urile fixe din supabase/seed.sql: artistul fictiv NOVA și campania „Neon pe asfalt”.
export const DEMO_ARTIST_ID = "00000000-0000-0000-0000-0000000000a1";
export const DEMO_CAMPAIGN_ID = "00000000-0000-0000-0000-0000000000c1";

// true = paginile care aplică prin QR-ul de demo sunt aprobate automat (plan/hackathon.md → Modul demo).
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
