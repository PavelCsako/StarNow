import { authRequired, jsonError, serviceClient } from "@/lib/supabase-server";

// Scoate o filmare deja urcată a campaniei (raw/{campaignId}/filmari/{name}).
// Storage-ul nu permite ștergerea din browser, așa că o face serverul, după ce verifică cine cere:
// adminul și managerul pot oricare campanie, artistul doar campaniile lui.

export async function DELETE(request: Request) {
  const db = serviceClient();
  if (!db) return jsonError(500, "Aplicația nu e conectată acum. Încearcă din nou în câteva momente.");

  const body = (await request.json().catch(() => null)) as { campaignId?: unknown; name?: unknown } | null;
  const campaignId = typeof body?.campaignId === "string" ? body.campaignId : "";
  const name = typeof body?.name === "string" ? body.name : "";
  if (!/^[0-9a-f-]{36}$/i.test(campaignId) || !name || /[\\/]/.test(name) || name.startsWith(".")) {
    return jsonError(400, "Filmarea nu e validă");
  }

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
    if (!allowed) return jsonError(403, "Nu poți modifica filmările acestei campanii");
  } else if (authRequired) {
    return jsonError(401, "Conectează-te ca să modifici filmările");
  }

  const { error } = await db.storage.from("raw").remove([`${campaignId}/filmari/${name}`]);
  if (error) return jsonError(500, "Nu am putut scoate filmarea. Încearcă din nou.");
  return Response.json({ removed: name });
}
