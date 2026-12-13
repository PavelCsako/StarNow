// Tipurile tabelelor din supabase/schema.sql și valorile fixe din
// plan/hackathon.md → „Contractele dintre părți”. Dacă schimbi ceva aici, schimbi și în schema.sql.

export const SNIPPET_TYPES = ["chorus", "hook", "verse", "drop"] as const;
export const SCENE_TYPES = ["closeup", "dance", "bts", "blooper", "other"] as const;
export const DESTINATIONS = ["artist", "kit"] as const;
export const CLIP_STATUSES = ["draft", "approved", "scheduled", "published"] as const;
export const CLIP_PHASES = ["before", "release", "after"] as const;
export const CLIP_AUDIENCES = ["artist", "fan"] as const;
export const FAN_PAGE_STATUSES = ["discovered", "pending", "approved", "rejected"] as const;
export const FAN_PAGE_SOURCES = ["application", "invitation", "discovery"] as const;
export const PLATFORMS = ["tiktok", "instagram", "facebook", "youtube"] as const;
export const JOB_TYPES = ["analyze", "render"] as const;
export const JOB_STATUSES = ["queued", "running", "done", "failed"] as const;
export const ACCOUNT_TYPES = ["official", "fan_page"] as const;
export const POST_STATUSES = ["scheduled", "published", "reminder_sent"] as const;

export type SnippetType = (typeof SNIPPET_TYPES)[number];
export type SceneType = (typeof SCENE_TYPES)[number];
export type Destination = (typeof DESTINATIONS)[number];
export type ClipStatus = (typeof CLIP_STATUSES)[number];
export type ClipPhase = (typeof CLIP_PHASES)[number];
export type ClipAudience = (typeof CLIP_AUDIENCES)[number];
export type FanPageStatus = (typeof FAN_PAGE_STATUSES)[number];
export type FanPageSource = (typeof FAN_PAGE_SOURCES)[number];
export type Platform = (typeof PLATFORMS)[number];
export type JobType = (typeof JOB_TYPES)[number];
export type JobStatus = (typeof JOB_STATUSES)[number];
export type AccountType = (typeof ACCOUNT_TYPES)[number];
export type PostStatus = (typeof POST_STATUSES)[number];

// Textele din interfață (română), ca toată lumea să folosească aceleași denumiri.
export const LABELS = {
  snippet: { chorus: "Refren", hook: "Hook", verse: "Vers", drop: "Drop" },
  scene: { closeup: "Close-up", dance: "Dans", bts: "Behind the scenes", blooper: "Blooper", other: "Altele" },
  clipStatus: { draft: "Ciornă", approved: "Aprobat", scheduled: "Programat", published: "Publicat" },
  phase: { before: "Înainte de lansare", release: "Ziua lansării", after: "După lansare" },
  fanPageStatus: { discovered: "Descoperite", pending: "În așteptare", approved: "Aprobate", rejected: "Respinse" },
  platform: { tiktok: "TikTok", instagram: "Instagram", facebook: "Facebook", youtube: "YouTube" },
} as const;

export type Artist = {
  id: string;
  name: string;
  manager_name: string | null;
  connected_accounts: Record<string, string>;
  created_at: string;
  // Roster-ul Global Records (supabase/auth.sql): goale la artiștii adăugați de mână.
  slug?: string | null;
  image_url?: string | null;
  profile_url?: string | null;
  label?: string | null;
};

export type Campaign = {
  id: string;
  artist_id: string;
  song_title: string;
  song_path: string | null;
  lyrics: string | null;
  release_date: string;
  days_before: number;
  days_after: number;
  platforms: Platform[];
  created_at: string;
};

export type Snippet = {
  id: string;
  campaign_id: string;
  type: SnippetType;
  start_s: number;
  end_s: number;
  label: string | null;
};

export type Scene = {
  id: string;
  campaign_id: string;
  source_file: string;
  start_s: number;
  end_s: number;
  type: SceneType | null;
  energy: number | null;
  description: string | null;
  song_offset_s: number | null;
  destination: Destination | null;
};

export type Clip = {
  id: string;
  campaign_id: string;
  scene_id: string | null;
  snippet_id: string | null;
  kind: string | null;
  phase: ClipPhase | null;
  file_song: string | null;
  file_nosong: string | null;
  duration_s: number | null;
  caption: string | null;
  hashtags: string[];
  hooks: string[];
  status: ClipStatus;
  potential_score: number | null;
  checks: Record<string, unknown>;
  scheduled_at: string | null;
  created_at: string;
  // Cui îi e dat clipul: contul artistului sau fan page-urile. Coloana poate lipsi din baze mai vechi;
  // aceeași valoare e mereu și în checks.audience.
  audience?: ClipAudience | null;
};

/** Cui îi e dat clipul: coloana `audience`, altfel `checks.audience`, altfel contul artistului. */
export function clipAudience(clip: Pick<Clip, "checks"> & { audience?: ClipAudience | null }): ClipAudience {
  const value = clip.audience ?? (clip.checks as { audience?: unknown } | null)?.audience;
  return value === "fan" ? "fan" : "artist";
}

export type Job = {
  id: string;
  campaign_id: string | null;
  type: JobType;
  status: JobStatus;
  payload: Record<string, unknown>;
  error: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
};

export type FanPage = {
  id: string;
  artist_id: string;
  handle: string;
  platform: Platform;
  followers: number;
  first_post_at: string | null;
  posts_last_30d: number;
  engagement_rate: number | null;
  posts_about_artist_pct: number | null;
  official_sound_uses: number;
  trust_score: number | null;
  reasons: string[];
  flags: string[];
  is_official: boolean;
  source: FanPageSource;
  status: FanPageStatus;
  agreement_accepted_at: string | null;
  age_confirmed: boolean;
  created_at: string;
};

export type PostingWindow = {
  id: string;
  campaign_id: string;
  starts_at: string;
  ends_at: string;
  allowed: string[];
  note: string | null;
};

export type Drop = {
  id: string;
  campaign_id: string;
  title: string;
  description: string | null;
  files: string[];
  embargo_until: string | null;
  expires_at: string;
  created_at: string;
};

export type DropDelivery = {
  id: string;
  drop_id: string;
  fan_page_id: string;
  files: string[];
  watermark_id: string;
  delivered_at: string;
  downloaded_at: string | null;
};

export type Upload = {
  id: string;
  campaign_id: string;
  fan_page_id: string;
  file_path: string | null;
  post_url: string | null;
  hashtag: string | null;
  material_used: string[];
  created_at: string;
};

export type ScheduledPost = {
  id: string;
  campaign_id: string;
  account_type: AccountType;
  fan_page_id: string | null;
  clip_id: string | null;
  upload_id: string | null;
  platform: Platform;
  scheduled_at: string;
  status: PostStatus;
};

export type Stat = {
  id: string;
  campaign_id: string;
  account_type: AccountType;
  fan_page_id: string | null;
  clip_id: string | null; // postarea oficială a acestui clip (pentru „Top clipuri”)
  upload_id: string | null; // postarea încărcată de fan page
  platform: Platform;
  post_url: string | null;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  sound_uses: number;
  captured_at: string;
};
