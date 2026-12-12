import { LABELS, type Clip, type DropDelivery, type FanPage, type Platform, type ScheduledPost, type Snippet, type Stat, type Upload } from "@/lib/types";

// Ipotezele din plan/alex.md, afișate pe dashboard cu nota lor.
export const MINUTES_SAVED_PER_CLIP = 40; // „ipoteză”
export const VALUE_PER_FAN_POST_USD = 150; // „estimare, NPR 2026”
export const TOP_FAN_POSTS = 5;

// Datele brute de pe care se calculează dashboard-ul (doar coloanele de care avem nevoie).
export type DashboardInput = {
  stats: Stat[];
  fanPages: Pick<FanPage, "id" | "handle" | "platform" | "status">[];
  deliveries: Pick<DropDelivery, "fan_page_id" | "downloaded_at">[];
  uploads: Pick<Upload, "fan_page_id">[];
  scheduled: Pick<ScheduledPost, "status">[];
  clips: Pick<Clip, "id" | "snippet_id" | "file_song">[];
  snippets: Pick<Snippet, "id" | "type" | "label">[];
};

export type DailyPoint = { day: string; label: string; official: number; fans: number; total: number };
export type FanPost = { id: string; handle: string; platform: Platform; shares: number; views: number; capturedAt: string };
export type BestSnippet = { name: string; views: number; sharePct: number };

export type Metrics = {
  views: number;
  likes: number;
  comments: number;
  shares: number;
  soundUses: number;
  reachOfficial: number;
  reachFans: number;
  fanPosts: number;
  equivalentValueUsd: number;
  renderedClips: number;
  hoursSaved: number;
  pages: { approved: number; downloaded: number; posted: number };
  schedule: { published: number; total: number };
  daily: DailyPoint[];
  topFanPosts: FanPost[];
  bestSnippet: BestSnippet | null;
};

const pad = (n: number) => String(n).padStart(2, "0");
// Ziua locală (nu UTC), ca un rând din „azi” să nu pice în altă zi.
const dayKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const dayLabel = (key: string) =>
  new Date(`${key}T12:00:00`).toLocaleDateString("ro-RO", { day: "numeric", month: "short" });

// Reach cumulat pe zile, separat pe cont oficial și fan page-uri. Zilele fără date repetă totalul anterior.
function buildDaily(stats: Stat[]): DailyPoint[] {
  if (stats.length === 0) return [];
  const perDay = new Map<string, { official: number; fans: number }>();
  for (const s of stats) {
    const key = dayKey(s.captured_at);
    const cur = perDay.get(key) ?? { official: 0, fans: 0 };
    if (s.account_type === "official") cur.official += s.views;
    else cur.fans += s.views;
    perDay.set(key, cur);
  }
  const keys = [...perDay.keys()].sort();
  const out: DailyPoint[] = [];
  let official = 0;
  let fans = 0;
  for (let d = new Date(`${keys[0]}T12:00:00`); dayKey(d.toISOString()) <= keys[keys.length - 1]; d.setDate(d.getDate() + 1)) {
    const key = dayKey(d.toISOString());
    const add = perDay.get(key);
    if (add) {
      official += add.official;
      fans += add.fans;
    }
    out.push({ day: key, label: dayLabel(key), official, fans, total: official + fans });
  }
  return out;
}

export function computeMetrics(input: DashboardInput): Metrics {
  const { stats, fanPages, deliveries, uploads, scheduled, clips, snippets } = input;

  let views = 0, likes = 0, comments = 0, shares = 0, soundUses = 0, reachOfficial = 0, reachFans = 0, fanPosts = 0;
  for (const s of stats) {
    views += s.views;
    likes += s.likes;
    comments += s.comments;
    shares += s.shares;
    soundUses += s.sound_uses;
    if (s.account_type === "official") reachOfficial += s.views;
    else {
      reachFans += s.views;
      fanPosts += 1; // o postare de fan = un rând de statistici al unui fan page
    }
  }

  // Fan page-uri active: dintre cele aprobate, câte au descărcat kitul și câte au postat.
  const handles = new Map(fanPages.map((p) => [p.id, p]));
  const approvedIds = new Set(fanPages.filter((p) => p.status === "approved").map((p) => p.id));
  const downloaded = new Set(deliveries.filter((d) => d.downloaded_at && approvedIds.has(d.fan_page_id)).map((d) => d.fan_page_id));
  const posted = new Set<string>();
  for (const s of stats) if (s.account_type === "fan_page" && s.fan_page_id && approvedIds.has(s.fan_page_id)) posted.add(s.fan_page_id);
  for (const u of uploads) if (approvedIds.has(u.fan_page_id)) posted.add(u.fan_page_id);

  // Ore economisite: clipurile randate ale campaniei (au fișier) × 40 de minute.
  const renderedClips = clips.filter((c) => c.file_song).length;

  // Top postări ale fanilor, după share-uri (rândurile din seed n-au link, deci le identificăm după pagină și dată).
  const topFanPosts: FanPost[] = stats
    .filter((s) => s.account_type === "fan_page" && s.fan_page_id)
    .sort((a, b) => b.shares - a.shares)
    .slice(0, TOP_FAN_POSTS)
    .map((s) => ({
      id: s.id,
      handle: handles.get(s.fan_page_id as string)?.handle ?? "pagină necunoscută",
      platform: s.platform,
      shares: s.shares,
      views: s.views,
      capturedAt: s.captured_at,
    }));

  // Cel mai bun snippet: vizualizările postărilor oficiale, grupate după snippetul din care vine clipul.
  const clipById = new Map(clips.map((c) => [c.id, c]));
  const snippetById = new Map(snippets.map((s) => [s.id, s]));
  const viewsBySnippet = new Map<string, number>();
  for (const s of stats) {
    if (s.account_type !== "official" || !s.clip_id) continue;
    const snippetId = clipById.get(s.clip_id)?.snippet_id;
    if (snippetId) viewsBySnippet.set(snippetId, (viewsBySnippet.get(snippetId) ?? 0) + s.views);
  }
  let bestSnippet: BestSnippet | null = null;
  for (const [id, v] of viewsBySnippet) {
    const snippet = snippetById.get(id);
    if (snippet && (!bestSnippet || v > bestSnippet.views)) {
      bestSnippet = {
        name: snippet.label ?? LABELS.snippet[snippet.type],
        views: v,
        sharePct: reachOfficial > 0 ? v / reachOfficial : 0,
      };
    }
  }

  return {
    views,
    likes,
    comments,
    shares,
    soundUses,
    reachOfficial,
    reachFans,
    fanPosts,
    equivalentValueUsd: fanPosts * VALUE_PER_FAN_POST_USD,
    renderedClips,
    hoursSaved: (renderedClips * MINUTES_SAVED_PER_CLIP) / 60,
    pages: { approved: approvedIds.size, downloaded: downloaded.size, posted: posted.size },
    schedule: { published: scheduled.filter((p) => p.status === "published").length, total: scheduled.length },
    daily: buildDaily(stats),
    topFanPosts,
    bestSnippet,
  };
}
