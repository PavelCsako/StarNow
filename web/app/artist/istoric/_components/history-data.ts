import { supabase } from "@/lib/supabase";
import type { Campaign, Clip } from "@/lib/types";

// Datele reale ale artistului, din toate campaniile lui: filmări, piesa, clipuri și vizualizările lor.

export type FileItem = { campaignId: string; name: string; size: number; at: string };
export type ClipItem = Pick<Clip, "id" | "campaign_id" | "kind" | "status" | "file_song" | "created_at" | "scheduled_at"> & { views: number };

export type HistoryData = {
  key: string; // campaniile pentru care s-a încărcat, ca să știm când datele sunt vechi
  footage: FileItem[];
  songs: FileItem[];
  clips: ClipItem[];
};

type StorageEntry = { name: string; id: string | null; created_at?: string | null; updated_at?: string | null; metadata?: { size?: number } | null };

// Ca listFiles, dar păstrează și data fișierului (lipsește din lib/storage).
async function listWithDates(folder: string): Promise<{ name: string; size: number; at: string | null }[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.storage.from("raw").list(folder, { limit: 200, sortBy: { column: "name", order: "asc" } });
  if (error || !data) return [];
  return (data as StorageEntry[])
    .filter((i) => i.id !== null)
    .map((i) => ({ name: i.name, size: Number(i.metadata?.size ?? 0), at: i.created_at ?? i.updated_at ?? null }));
}

export const campaignsKey = (campaigns: Campaign[]) => campaigns.map((c) => c.id).join(",");

export async function fetchHistory(campaigns: Campaign[]): Promise<HistoryData> {
  const key = campaignsKey(campaigns);
  if (!supabase || campaigns.length === 0) return { key, footage: [], songs: [], clips: [] };
  const ids = campaigns.map((c) => c.id);

  const [files, clipsRes] = await Promise.all([
    Promise.all(
      campaigns.map(async (c) => {
        const [root, footage] = await Promise.all([listWithDates(c.id), listWithDates(`${c.id}/filmari`)]);
        return { c, root, footage };
      }),
    ),
    supabase
      .from("clips")
      .select("id, campaign_id, kind, status, file_song, created_at, scheduled_at")
      .in("campaign_id", ids)
      .order("created_at", { ascending: false }),
  ]);

  const footage: FileItem[] = [];
  const songs: FileItem[] = [];
  for (const { c, root, footage: f } of files) {
    for (const file of f) footage.push({ campaignId: c.id, name: file.name, size: file.size, at: file.at ?? c.created_at });
    const song = c.song_path ? root.find((r) => r.name === c.song_path) : undefined;
    if (song) songs.push({ campaignId: c.id, name: song.name, size: song.size, at: song.at ?? c.created_at });
  }

  const rows = (clipsRes.data ?? []) as Omit<ClipItem, "views">[];
  const views = new Map<string, number>();
  if (rows.length > 0) {
    const stats = await supabase.from("stats").select("clip_id, views").in("clip_id", rows.map((r) => r.id));
    for (const s of (stats.data ?? []) as { clip_id: string; views: number | null }[]) {
      views.set(s.clip_id, (views.get(s.clip_id) ?? 0) + Number(s.views ?? 0));
    }
  }
  return { key, footage, songs, clips: rows.map((r) => ({ ...r, views: views.get(r.id) ?? 0 })) };
}
