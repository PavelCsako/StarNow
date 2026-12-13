import { addDays } from "@/lib/format";
import { newId } from "@/lib/id";
import { friendlyError, NOT_CONNECTED, supabase } from "@/lib/supabase";
import { clipAudience, type Campaign, type Clip, type Platform } from "@/lib/types";

// Programarea automată a clipurilor aprobate: 18:00 sau 20:00 ora României, un clip per slot.

const SLOT_HOURS = [18, 20] as const;
const TZ = "Europe/Bucharest";
const AUTO_PLATFORMS: Platform[] = ["tiktok", "instagram"];

function tzOffsetMs(ts: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(ts));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - ts;
}

/** „2026-12-17”, 18 → ISO UTC pentru 18:00 ora României. */
export function bucharestIso(date: string, hour: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, hour);
  const approx = guess - tzOffsetMs(guess);
  return new Date(guess - tzOffsetMs(approx)).toISOString();
}

/** Ziua (YYYY-MM-DD) și ora unui timestamp, în ora României. */
function bucharestSlotKey(iso: string): string {
  const ts = new Date(iso).getTime();
  const local = new Date(ts + tzOffsetMs(ts));
  return `${local.toISOString().slice(0, 10)}|${local.getUTCHours()}`;
}

function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) out.push(day);
  return out;
}

type Slot = { date: string; hour: number };

/** Sloturile libere dintr-un interval de zile: mai întâi toate 18:00, apoi toate 20:00, ca postările să se împrăștie. */
function freeSlots(days: string[], taken: Set<string>, now: number): Slot[] {
  const slots: Slot[] = [];
  for (const hour of SLOT_HOURS) {
    for (const date of days) {
      if (taken.has(`${date}|${hour}`)) continue;
      if (new Date(bucharestIso(date, hour)).getTime() <= now) continue;
      slots.push({ date, hour });
    }
  }
  return slots;
}

export type ScheduleResult = { clips: number; posts: number; skipped: number };

/** Programează clipurile aprobate fără dată. Aruncă Error cu mesaj în română dacă o scriere eșuează. */
export async function scheduleApprovedClips(campaign: Campaign): Promise<ScheduleResult> {
  if (!supabase) throw new Error(NOT_CONNECTED);
  const platforms = AUTO_PLATFORMS.filter((p) => campaign.platforms.includes(p));
  if (platforms.length === 0) throw new Error("Campania nu are TikTok sau Instagram printre platforme");

  const [clipsRes, postsRes] = await Promise.all([
    supabase.from("clips").select("*").eq("campaign_id", campaign.id).eq("status", "approved").is("scheduled_at", null),
    supabase.from("scheduled_posts").select("scheduled_at").eq("campaign_id", campaign.id).eq("account_type", "official"),
  ]);
  if (clipsRes.error) throw new Error(friendlyError(clipsRes.error.message));
  if (postsRes.error) throw new Error(friendlyError(postsRes.error.message));
  // Doar clipurile contului oficial: cele pentru fan page-uri pleacă prin drop, nu în calendar.
  const clips = ((clipsRes.data ?? []) as Clip[]).filter((c) => clipAudience(c) !== "fan");
  if (clips.length === 0) return { clips: 0, posts: 0, skipped: 0 };

  const taken = new Set<string>((postsRes.data ?? []).map((p: { scheduled_at: string }) => bucharestSlotKey(p.scheduled_at)));
  const now = Date.now();
  const release = campaign.release_date.slice(0, 10);
  const first = addDays(release, -campaign.days_before);
  const last = addDays(release, campaign.days_after);
  const ranges: Record<"before" | "release" | "after" | "any", string[]> = {
    before: daysBetween(first, addDays(release, -1)),
    release: [release],
    after: daysBetween(addDays(release, 1), last),
    any: daysBetween(first, last),
  };

  let postCount = 0;
  let scheduledClips = 0;
  for (const clip of clips) {
    const phase = clip.phase ?? "any";
    // întâi zilele fazei clipului; dacă sunt pline, orice slot liber din perioada campaniei
    const slot = freeSlots(ranges[phase], taken, now)[0] ?? freeSlots(ranges.any, taken, now)[0];
    if (!slot) continue;
    taken.add(`${slot.date}|${slot.hour}`);
    const at = bucharestIso(slot.date, slot.hour);

    const rows = platforms.map((platform) => ({
      id: newId(),
      campaign_id: campaign.id,
      account_type: "official" as const,
      clip_id: clip.id,
      platform,
      scheduled_at: at,
    }));
    const inserted = await supabase.from("scheduled_posts").insert(rows);
    if (inserted.error) throw new Error(friendlyError(inserted.error.message));
    const updated = await supabase.from("clips").update({ status: "scheduled", scheduled_at: at }).eq("id", clip.id);
    if (updated.error) {
      await supabase.from("scheduled_posts").delete().in("id", rows.map((r) => r.id));
      throw new Error(friendlyError(updated.error.message));
    }
    postCount += rows.length;
    scheduledClips += 1;
  }
  return { clips: scheduledClips, posts: postCount, skipped: clips.length - scheduledClips };
}
