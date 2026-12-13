"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { CalendarCheck, Loader2 } from "lucide-react";
import { friendlyError, NOT_CONNECTED, supabase } from "@/lib/supabase";
import { addDays, formatDate, formatDay } from "@/lib/format";
import { LABELS, type Campaign, type PostingWindow } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useCampaign } from "@/components/campaign/campaign-context";
import { PostSheet } from "./post-sheet";
import { scheduleApprovedClips } from "./schedule";
import { POST_SELECT, type CalendarPost } from "./types";
import type { DropRequest } from "./calendar-view";
import { WindowsSection } from "./windows-section";

// FullCalendar atinge `window` la import: îl încărcăm doar în browser.
const CalendarView = dynamic(() => import("./calendar-view"), {
  ssr: false,
  loading: () => <p className="p-4 text-sm text-muted-foreground">Se încarcă calendarul…</p>,
});

type Data = { posts: CalendarPost[]; windows: PostingWindow[] };
type AccountFilter = "all" | "official" | "fan_page";

async function fetchData(campaignId: string): Promise<Data | { error: string }> {
  if (!supabase) return { error: NOT_CONNECTED };
  const [posts, windows] = await Promise.all([
    supabase.from("scheduled_posts").select(POST_SELECT).eq("campaign_id", campaignId).order("scheduled_at"),
    supabase.from("posting_windows").select("*").eq("campaign_id", campaignId).order("starts_at"),
  ]);
  const failed = posts.error ?? windows.error;
  if (failed) return { error: friendlyError(failed.message) };
  return { posts: (posts.data ?? []) as unknown as CalendarPost[], windows: (windows.data ?? []) as PostingWindow[] };
}

function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// sfârșit exclusiv: ziua în care se termină fereastra intră în ea, în afară de cazul în care se termină exact la miezul nopții
function windowEndDate(end: Date): string {
  const atMidnight = end.getHours() === 0 && end.getMinutes() === 0;
  return atMidnight ? localDate(end) : addDays(localDate(end), 1);
}

const MOBILE_QUERY = "(max-width: 767px)";
function subscribeMobile(callback: () => void) {
  const query = window.matchMedia(MOBILE_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
const useIsMobile = () =>
  useSyncExternalStore(subscribeMobile, () => window.matchMedia(MOBILE_QUERY).matches, () => false);

export function CampaignCalendar() {
  const { campaign } = useCampaign();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [account, setAccount] = useState<AccountFilter>("all");
  const [platform, setPlatform] = useState<string>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const mobile = useIsMobile();

  const apply = useCallback((result: Data | { error: string }) => {
    if ("error" in result) setError(result.error);
    else {
      setData(result);
      setError(null);
    }
  }, []);

  const refresh = useCallback(async () => {
    if (campaign) apply(await fetchData(campaign.id));
  }, [campaign, apply]);

  useEffect(() => {
    if (!campaign) return;
    let cancelled = false;
    void fetchData(campaign.id).then((result) => {
      if (!cancelled) apply(result);
    });
    return () => {
      cancelled = true;
    };
  }, [campaign, apply]);

  const posts = useMemo(() => data?.posts ?? [], [data]);
  const platformsInData = useMemo(() => [...new Set(posts.map((p) => p.platform))], [posts]);

  const events = useMemo(() => {
    if (!campaign || !data) return [];
    const list = posts
      .filter((p) => (account === "all" || p.account_type === account) && (platform === "all" || p.platform === platform))
      .map((p) => {
        const official = p.account_type === "official";
        const what = official ? (p.clip?.kind ?? "clip") : `@${p.fan_page?.handle ?? "fan page"}`;
        return {
          id: p.id,
          title: `${LABELS.platform[p.platform]} · ${what}`,
          start: p.scheduled_at,
          color: official ? "#3cb371" : "#228b22",
          contrastColor: official ? "#052e16" : "#ffffff",
          display: "block",
          editable: official && p.status === "scheduled",
          extendedProps: { postId: p.id },
        };
      });
    const backgrounds = data.windows.map((w) => ({
      id: `w-${w.id}`,
      title: w.note ?? "Fereastră pentru fani",
      // în dayGrid fundalul se desenează doar pentru evenimente pe zile întregi
      start: localDate(new Date(w.starts_at)),
      end: windowEndDate(new Date(w.ends_at)),
      allDay: true,
      display: "background",
      extendedProps: { kind: "window" },
    }));
    const release = {
      id: "release",
      title: "Lansare",
      start: campaign.release_date.slice(0, 10),
      allDay: true,
      display: "background",
      extendedProps: { kind: "release" },
    };
    return [...list, ...backgrounds, release];
  }, [campaign, data, posts, account, platform]);

  async function handleMove({ id, oldStart, newStart, revert }: DropRequest) {
    const post = posts.find((p) => p.id === id);
    if (!post || !supabase) return revert();
    // aceeași oră, altă zi: mutăm cu diferența de zile calendaristice
    const dayDiff = Math.round(
      (Date.UTC(newStart.getFullYear(), newStart.getMonth(), newStart.getDate()) -
        Date.UTC(oldStart.getFullYear(), oldStart.getMonth(), oldStart.getDate())) /
        86_400_000,
    );
    if (dayDiff === 0) return;
    const moved = new Date(post.scheduled_at);
    moved.setDate(moved.getDate() + dayDiff);
    const iso = moved.toISOString();

    const failMove = (message: string) => {
      revert();
      toast.error(`Nu am putut muta postarea: ${message}`);
    };
    // Un clip are câte o postare pe fiecare platformă, la aceeași oră: le mutăm împreună,
    // ca data clipului (clips.scheduled_at) să rămână aceeași cu a postărilor lui.
    const ids = post.clip_id
      ? posts
          .filter((p) => p.clip_id === post.clip_id && p.account_type === "official" && p.scheduled_at === post.scheduled_at)
          .map((p) => p.id)
      : [id];
    const postRes = await supabase.from("scheduled_posts").update({ scheduled_at: iso }).in("id", ids);
    if (postRes.error) return failMove(friendlyError(postRes.error.message));
    if (post.clip_id) {
      const clipRes = await supabase.from("clips").update({ scheduled_at: iso }).eq("id", post.clip_id);
      if (clipRes.error) {
        await supabase.from("scheduled_posts").update({ scheduled_at: post.scheduled_at }).in("id", ids);
        return failMove(friendlyError(clipRes.error.message));
      }
    }
    setData((current) => current && { ...current, posts: current.posts.map((p) => (ids.includes(p.id) ? { ...p, scheduled_at: iso } : p)) });
    toast.success(
      ids.length > 1
        ? `Clipul a fost mutat pe ${formatDay(iso)}, pe toate cele ${ids.length} platforme`
        : `Postarea a fost mutată pe ${formatDay(iso)}`,
    );
  }

  async function handleSchedule(c: Campaign) {
    setScheduling(true);
    try {
      const result = await scheduleApprovedClips(c);
      if (result.clips === 0 && result.skipped === 0) toast.info("Nu există clipuri aprobate de programat");
      else if (result.posts === 0) toast.warning("Nu am găsit sloturi libere în perioada campaniei");
      else {
        toast.success(
          `${result.posts} postări programate (${result.clips} clipuri)${result.skipped ? `, ${result.skipped} fără slot liber` : ""}`,
        );
      }
    } catch (e) {
      toast.error(`Programarea s-a oprit: ${friendlyError(e instanceof Error ? e.message : null)}`, {
        description: "Clipurile programate până la eroare rămân în calendar.",
      });
    } finally {
      setScheduling(false);
      // reîncărcăm și după o eroare: ce s-a scris deja trebuie să apară în calendar
      void refresh();
    }
  }

  if (!campaign) return null;
  const openPost = posts.find((p) => p.id === openId) ?? null;
  const initialDate = addDays(campaign.release_date, -campaign.days_before);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading">Calendarul „{campaign.song_title}”</h1>
          <p className="text-sm text-muted-foreground">
            {formatDate(initialDate, false)} – {formatDate(addDays(campaign.release_date, campaign.days_after))} · lansare {formatDate(campaign.release_date)}
          </p>
        </div>
        <Button onClick={() => void handleSchedule(campaign)} disabled={scheduling}>
          {scheduling ? <Loader2 className="animate-spin" /> : <CalendarCheck />}
          Programează clipurile aprobate
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <ChipGroup
          label="Cont"
          value={account}
          onChange={(v) => setAccount(v as AccountFilter)}
          options={[
            ["all", "Toate"],
            ["official", "Oficial"],
            ["fan_page", "Fan page-uri"],
          ]}
        />
        <ChipGroup
          label="Platformă"
          value={platform}
          onChange={setPlatform}
          options={[["all", "Toate"], ...platformsInData.map((p): [string, string] => [p, LABELS.platform[p]])]}
        />
      </div>

      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <Legend color="#3cb371" label="Oficial" />
        <Legend color="#228b22" label="Fan page-uri" />
        <Legend color="#86efac55" label="Ferestre pentru fani" />
        <Legend color="#facc1566" label="Lansare" />
      </ul>

      {error && <p className="rounded-xl border border-destructive/50 p-3 text-sm text-destructive">Nu am putut încărca calendarul: {error}</p>}

      <Card size="sm">
        <CardContent className={cn("px-2 sm:px-4", !data && "min-h-40")}>
          {data ? (
            <CalendarView
              key={campaign.id}
              events={events}
              initialDate={initialDate}
              mobile={mobile}
              onOpen={setOpenId}
              onMove={(request) => void handleMove(request)}
            />
          ) : (
            !error && <p className="p-4 text-sm text-muted-foreground">Se încarcă postările…</p>
          )}
        </CardContent>
      </Card>

      <WindowsSection campaignId={campaign.id} windows={data?.windows ?? []} onChanged={refresh} />
      <PostSheet post={openPost} onClose={() => setOpenId(null)} />
    </div>
  );
}

function ChipGroup({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      {options.map(([v, text]) => (
        <Button key={v} size="xs" variant={value === v ? "default" : "outline"} onClick={() => onChange(v)}>
          {text}
        </Button>
      ))}
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className="sn-legend-dot" style={{ background: color }} />
      {label}
    </li>
  );
}
