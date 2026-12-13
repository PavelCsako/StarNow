import { askNotificationPermission } from "@/components/campaign/job-watcher";
import { listFiles } from "@/lib/storage";
import { DEMO_NO_MONTAGE } from "@/lib/demo-role";
import { inDemo, supabase } from "@/lib/supabase";

/** Câte reel-uri face un montaj: 14 în total, dintre care 5 pentru contul artistului. */
export const RENDER_PAYLOAD = { max_clips: 8, artist_clips: 4 } as const;

/**
 * Pornește montajul complet al campaniei: întâi analiza filmărilor, apoi generarea reel-urilor.
 * Întoarce un mesaj prietenos dacă n-a mers, altfel null.
 */
export async function startMontage(campaignId: string): Promise<string | null> {
  if (!supabase) return "Aplicația nu e conectată acum. Încearcă din nou în câteva momente.";
  if (await inDemo()) return DEMO_NO_MONTAGE; // contul demo nu pornește procesări
  askNotificationPermission(); // ca notificarea „Reel-urile sunt gata” să apară și când fereastra e în spate
  // Câte un insert pe rând, ca `created_at` să păstreze ordinea (analiza trebuie să ruleze prima).
  const steps = [
    { campaign_id: campaignId, type: "analyze", payload: {} },
    { campaign_id: campaignId, type: "render", payload: { ...RENDER_PAYLOAD } },
  ];
  for (const row of steps) {
    const { error } = await supabase.from("jobs").insert(row);
    if (error) return "Nu am putut porni montajul. Încearcă din nou în câteva momente.";
  }
  return null;
}

export type MontageReadiness = { footage: boolean; song: boolean };

/** Are campania filmări (urcate sau deja analizate de pe calculatorul de montaj) și piesa încărcată? */
export async function fetchMontageReadiness(campaign: { id: string; song_path: string | null }): Promise<MontageReadiness> {
  if (!supabase) return { footage: false, song: false };
  const [root, films, scenes] = await Promise.all([
    listFiles("raw", campaign.id),
    listFiles("raw", `${campaign.id}/filmari`),
    supabase.from("scenes").select("id", { count: "exact", head: true }).eq("campaign_id", campaign.id),
  ]);
  return {
    footage: films.length > 0 || (scenes.count ?? 0) > 0,
    song: Boolean(campaign.song_path && root.some((f) => f.name === campaign.song_path)),
  };
}
