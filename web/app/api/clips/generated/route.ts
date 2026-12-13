import { authRequired, jsonError, serviceClient } from "@/lib/supabase-server";

// Șterge reel-urile făcute de montaje (clips cu `checks.stil`) ale unei campanii, cu fișierele lor.
// Clipurile demo și cele din istoric rămân. Butonul e în „Reel-uri noi”, ca demo-ul să pornească de la zero.
// Adminul și managerul pot orice campanie, artistul doar campaniile lui.

export async function DELETE(request: Request) {
  const db = serviceClient();
  if (!db) return jsonError(500, "Aplicația nu e conectată acum. Încearcă din nou în câteva momente.");

  const body = (await request.json().catch(() => null)) as { campaignId?: unknown } | null;
  const campaignId = typeof body?.campaignId === "string" ? body.campaignId : "";
  if (!/^[0-9a-f-]{36}$/i.test(campaignId)) return jsonError(400, "Campania nu e validă");

  const { data: campaign } = await db.from("campaigns").select("artist_id").eq("id", campaignId).maybeSingle();
  if (!campaign) return jsonError(404, "Campania nu există");

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (token) {
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) return jsonError(401, "Sesiunea a expirat. Conectează-te din nou.");
    const { data: profile } = await db.from("profiles").select("role,artist_id").eq("id", data.user.id).maybeSingle();
    const allowed =
      profile?.role === "admin" ||
      profile?.role === "manager" ||
      (profile?.role === "artist" && profile.artist_id === campaign.artist_id);
    if (!allowed) return jsonError(403, "Nu poți modifica reel-urile acestei campanii");
  } else if (authRequired) {
    return jsonError(401, "Conectează-te ca să ștergi reel-urile");
  }

  const { data: clips, error } = await db
    .from("clips")
    .select("id,file_song,file_nosong,checks")
    .eq("campaign_id", campaignId);
  if (error) return jsonError(500, "Nu am putut citi reel-urile. Încearcă din nou.");
  const generated = (clips ?? []).filter(
    (c) => c.checks && typeof (c.checks as Record<string, unknown>).stil === "string",
  );
  if (generated.length === 0) return Response.json({ removed: 0 });

  const files = generated
    .flatMap((c) => [c.file_song, c.file_nosong])
    .filter((f): f is string => typeof f === "string" && f.startsWith("clips/"))
    .map((f) => f.slice("clips/".length));
  if (files.length) await db.storage.from("clips").remove(files);
  const { error: delError } = await db.from("clips").delete().in("id", generated.map((c) => c.id));
  if (delError) return jsonError(500, "Nu am putut șterge reel-urile. Încearcă din nou.");
  return Response.json({ removed: generated.length });
}
