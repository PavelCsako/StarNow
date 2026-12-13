import { connection } from "next/server";
import { authRequired, jsonError, requireAdmin, serverClient } from "@/lib/supabase-server";
import { parseRoster, ROSTER_LABEL, ROSTER_SOURCE } from "@/lib/roster";

// Sincronizează roster-ul Global Records de pe globalrecords.com/our-artists în tabela `artists`.
// GET: Vercel Cron (web/vercel.json), o dată pe zi. POST: butonul „Actualizează lista” din manager.
// Artiștii care dispar de pe site rămân în baza de date (pot avea conturi și campanii).

async function sync(): Promise<Response> {
  const db = serverClient();
  if (!db) return jsonError(500, "Aplicația nu e conectată acum. Încearcă din nou în câteva momente.");

  let html: string;
  try {
    const res = await fetch(ROSTER_SOURCE, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; StarNow roster sync; hackathon demo)" },
      cache: "no-store",
    });
    if (!res.ok) return jsonError(502, "globalrecords.com nu răspunde acum. Încearcă din nou mai târziu.");
    html = await res.text();
  } catch {
    return jsonError(502, "Nu am putut citi globalrecords.com");
  }

  const roster = parseRoster(html);
  if (roster.length === 0) return jsonError(502, "Nu am găsit artiști pe globalrecords.com. Încearcă din nou mai târziu.");

  const existing = await db.from("artists").select("slug").not("slug", "is", null);
  const known = new Set((existing.data ?? []).map((a: { slug: string }) => a.slug));
  const now = new Date().toISOString();
  const { error } = await db.from("artists").upsert(
    roster.map((a) => ({ ...a, label: ROSTER_LABEL, synced_at: now })),
    { onConflict: "slug" },
  );
  if (error) return jsonError(500, error.message);
  const added = roster.filter((a) => !known.has(a.slug)).map((a) => a.name);
  return Response.json({ total: roster.length, added });
}

export async function GET(request: Request) {
  await connection(); // rulează la fiecare cerere, nu la build
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) return jsonError(401, "Neautorizat");
  return sync();
}

export async function POST(request: Request) {
  if (authRequired) {
    const check = await requireAdmin(request);
    if (!check.ok) return jsonError(check.status, check.error);
  }
  return sync();
}
