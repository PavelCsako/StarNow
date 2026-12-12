"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Archive, Eye, Film, Loader2, Music2, Radio, Sparkles, Video } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatBytes, formatCompact, formatDate } from "@/lib/format";
import { FICTIONAL_NOTE, VIDEO_KIND_LABEL, fictionalStats } from "@/lib/fictional";
import { LABELS } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useCampaign } from "@/components/campaign/campaign-context";
import { ClipVideo, kindLabel } from "../../clipuri/_components/clip-shared";
import { campaignsKey, fetchHistory, type HistoryData } from "./history-data";

type EventType = "footage" | "song" | "clip" | "published";
type Event = {
  id: string;
  type: EventType;
  at: string; // ISO
  campaign: string;
  title: string;
  detail: string;
  clipPath?: string | null;
};

const EVENT_META = {
  footage: { label: "Filmare încărcată", icon: Film, tone: "text-role-manager" },
  song: { label: "Piesa încărcată", icon: Music2, tone: "text-role-label" },
  clip: { label: "Clip generat", icon: Sparkles, tone: "text-brand" },
  published: { label: "Clip publicat", icon: Radio, tone: "text-brand" },
} as const;

type Filter = "all" | "footage" | "clips";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Toate" },
  { value: "footage", label: "Filmări" },
  { value: "clips", label: "Clipuri" },
];

const monthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("ro-RO", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
};
const dayLabel = (iso: string) => formatDate(iso.slice(0, 10), false);
const VIDEOS_SHOWN = 8; // câte clipuri din arhivă se văd înainte de „Arată toate”

export function History() {
  const { artist, campaigns } = useCampaign();
  const [data, setData] = useState<HistoryData | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [showAllVideos, setShowAllVideos] = useState(false);

  const key = campaignsKey(campaigns);
  useEffect(() => {
    let cancelled = false;
    void fetchHistory(campaigns).then((next) => {
      if (!cancelled) setData(next);
    });
    return () => {
      cancelled = true;
    };
    // `key` identifică lista de campanii; `campaigns` e luat din aceeași randare.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const loading = data?.key !== key;
  const names = useMemo(() => new Map(campaigns.map((c) => [c.id, c.song_title])), [campaigns]);

  const events = useMemo<Event[]>(() => {
    if (!data) return [];
    const out: Event[] = [];
    const name = (id: string) => names.get(id) ?? "Campanie";
    for (const f of data.footage)
      out.push({ id: `f-${f.campaignId}-${f.name}`, type: "footage", at: f.at, campaign: name(f.campaignId), title: f.name, detail: f.size ? formatBytes(f.size) : "" });
    for (const s of data.songs)
      out.push({ id: `s-${s.campaignId}`, type: "song", at: s.at, campaign: name(s.campaignId), title: s.name, detail: s.size ? formatBytes(s.size) : "" });
    for (const c of data.clips) {
      const base = { campaign: name(c.campaign_id), title: kindLabel(c.kind), clipPath: c.file_song };
      const views = c.views > 0 ? `${formatCompact(c.views)} vizualizări` : "";
      out.push({ ...base, id: `c-${c.id}`, type: "clip", at: c.created_at, detail: [LABELS.clipStatus[c.status], views].filter(Boolean).join(" · ") });
      if (c.status === "published")
        out.push({ ...base, id: `p-${c.id}`, type: "published", at: c.scheduled_at ?? c.created_at, detail: views });
    }
    return out.sort((a, b) => b.at.localeCompare(a.at));
  }, [data, names]);

  const kpi = {
    footage: data?.footage.length ?? 0,
    clips: data?.clips.length ?? 0,
    published: data?.clips.filter((c) => c.status === "published").length ?? 0,
    views: data?.clips.reduce((sum, c) => sum + c.views, 0) ?? 0,
  };

  const archive = useMemo(() => (artist ? fictionalStats(artist) : null), [artist]);

  const visible = events.filter((e) => filter === "all" || (filter === "footage" ? e.type === "footage" || e.type === "song" : e.type === "clip" || e.type === "published"));
  const byYear = groupByYear(visible);

  return (
    <>
      <section className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold sm:text-4xl">Istoricul videoclipurilor</h1>
        <p className="text-sm text-muted-foreground">
          Tot ce ai încărcat și generat în StarNow{artist ? `, ${artist.name}` : ""}, din toate campaniile, plus arhiva dinainte.
        </p>
      </section>

      <section aria-label="Date reale StarNow" className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <h2 className="font-heading text-lg font-semibold">În StarNow</h2>
          <Badge variant="secondary">date reale</Badge>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi icon={Film} label="Filmări încărcate" value={kpi.footage} loading={loading} />
          <Kpi icon={Sparkles} label="Clipuri generate" value={kpi.clips} loading={loading} />
          <Kpi icon={Radio} label="Clipuri publicate" value={kpi.published} loading={loading} />
          <Kpi icon={Eye} label="Vizualizări" value={formatCompact(kpi.views)} loading={loading} />
        </div>
      </section>

      <section className="flex flex-col gap-4" aria-label="Cronologie">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-heading text-lg font-semibold">Cronologie</h2>
          <div className="inline-flex rounded-lg bg-muted p-0.5 text-sm" role="group" aria-label="Filtru">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  "rounded-md px-3 py-1 transition-colors",
                  filter === f.value ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Se încarcă istoricul…
          </p>
        ) : campaigns.length === 0 ? (
          <Empty>
            Nu ai nicio campanie încă.{" "}
            <Link href="/artist/campanie/noua" className="text-brand underline-offset-4 hover:underline">
              Creează prima campanie
            </Link>
            .
          </Empty>
        ) : visible.length === 0 ? (
          <Empty>
            {events.length === 0
              ? "Nu ai încărcat încă niciun fișier și nu ai generat clipuri."
              : "Nimic de arătat la filtrul ales."}{" "}
            <Link href="/artist/campanie" className="text-brand underline-offset-4 hover:underline">
              Încarcă piesa și filmările
            </Link>
            .
          </Empty>
        ) : (
          <div className="flex flex-col gap-8">
            {byYear.map(({ year, months }) => (
              <div key={year} className="flex flex-col gap-4">
                <h3 className="border-b border-line pb-1 font-heading text-2xl font-semibold">{year}</h3>
                {months.map(({ month, items }) => (
                  <div key={month} className="flex flex-col gap-2">
                    <h4 className="text-sm font-semibold tracking-wider text-muted-foreground uppercase">
                      {monthLabel(month)} · {items.length}
                    </h4>
                    <ol className="relative ml-3 flex flex-col gap-3 border-l border-line pl-5">
                      {items.map((e) => (
                        <TimelineItem key={e.id} event={e} />
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </section>

      {archive && (
        <section className="flex flex-col gap-4" aria-label="Arhivă">
          <div className="flex flex-wrap items-center gap-2">
            <Archive className="size-5 text-muted-foreground" />
            <h2 className="font-heading text-lg font-semibold">Arhivă (înainte de StarNow)</h2>
            <Badge variant="outline">{FICTIONAL_NOTE}</Badge>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi icon={Film} label="Filmări (arhivă)" value={archive.totals.rawFiles} archive />
            <Kpi icon={Sparkles} label="Clipuri (arhivă)" value={archive.campaigns.reduce((s, c) => s + c.clips, 0)} archive />
            <Kpi icon={Radio} label="Publicate (arhivă)" value={archive.campaigns.reduce((s, c) => s + c.published, 0)} archive />
            <Kpi icon={Eye} label="Vizualizări (arhivă)" value={formatCompact(archive.totals.views)} archive />
          </div>

          {(filter === "all" || filter === "footage") && (
            <div className="grid gap-3 sm:grid-cols-2">
              {archive.campaigns.map((c) => (
                <Card key={c.id} size="sm" className="border border-dashed border-line">
                  <CardContent className="flex flex-col gap-2">
                    <div>
                      <p className="font-medium">{c.title}</p>
                      <p className="text-xs text-muted-foreground">Lansare: {formatDate(c.releaseDate)}</p>
                    </div>
                    <dl className="grid grid-cols-4 gap-2 text-center text-xs">
                      <Stat label="Filmări" value={c.rawFiles} />
                      <Stat label="Clipuri" value={c.clips} />
                      <Stat label="Publicate" value={c.published} />
                      <Stat label="Views" value={formatCompact(c.views)} />
                    </dl>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {(filter === "all" || filter === "clips") && (
            <>
              <h3 className="text-sm font-semibold tracking-wider text-muted-foreground uppercase">Cele mai văzute clipuri</h3>
              <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                {/* Primele 8 după vizualizări; restul la cerere, ca pagina să nu devină un zid de carduri. */}
                {[...archive.videos]
                  .sort((a, b) => b.views - a.views)
                  .slice(0, showAllVideos ? undefined : VIDEOS_SHOWN)
                  .map((v) => (
                  <li key={v.id} className="overflow-hidden rounded-xl border border-line">
                    <div className="relative flex aspect-[9/12] items-end bg-gradient-to-br from-role-artist/30 via-muted to-role-manager/30 p-2">
                      <Video className="absolute top-2 right-2 size-4 text-muted-foreground" />
                      <Badge variant="secondary">{VIDEO_KIND_LABEL[v.kind]}</Badge>
                    </div>
                    <div className="flex flex-col gap-0.5 p-2 text-xs">
                      <p className="truncate font-medium">{v.title}</p>
                      <p className="truncate text-muted-foreground">
                        {LABELS.platform[v.platform]} · {formatDate(v.publishedAt.slice(0, 10), false)}
                      </p>
                      <p className="truncate text-muted-foreground">
                        {v.postedBy === "fan" && v.fanHandle ? `@${v.fanHandle.replace(/^@/, "")}` : "Cont oficial"}
                      </p>
                      <p className="flex items-center gap-1 font-semibold tabular-nums">
                        <Eye className="size-3" /> {formatCompact(v.views)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              {archive.videos.length > VIDEOS_SHOWN && (
                <button
                  type="button"
                  onClick={() => setShowAllVideos((v) => !v)}
                  className="w-fit text-sm text-brand underline-offset-4 hover:underline"
                >
                  {showAllVideos ? "Arată mai puține" : `Arată toate (${archive.videos.length})`}
                </button>
              )}
            </>
          )}
        </section>
      )}
    </>
  );
}

function groupByYear(events: Event[]) {
  const years: { year: string; months: { month: string; items: Event[] }[] }[] = [];
  for (const e of events) {
    const month = e.at.slice(0, 7);
    const year = month.slice(0, 4);
    let y = years.at(-1);
    if (!y || y.year !== year) years.push((y = { year, months: [] }));
    let m = y.months.at(-1);
    if (!m || m.month !== month) y.months.push((m = { month, items: [] }));
    m.items.push(e);
  }
  return years;
}

function TimelineItem({ event: e }: { event: Event }) {
  const meta = EVENT_META[e.type];
  const Icon = meta.icon;
  return (
    <li className="relative">
      <span className="absolute -left-[31px] grid size-6 place-items-center rounded-full border border-line bg-background">
        <Icon className={cn("size-3.5", meta.tone)} />
      </span>
      <div className="flex gap-3 rounded-xl border border-line p-3">
        {e.clipPath && (
          <div className="aspect-[9/16] w-16 shrink-0 overflow-hidden rounded-md bg-muted">
            <ClipVideo path={e.clipPath} className="[&_svg]:size-4" />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className={cn("text-xs font-semibold", meta.tone)}>{meta.label}</p>
          <p className="truncate text-sm font-medium">{e.title}</p>
          <p className="truncate text-xs text-muted-foreground">
            {e.campaign} · {dayLabel(e.at)}
            {e.detail ? ` · ${e.detail}` : ""}
          </p>
        </div>
      </div>
    </li>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  loading,
  archive,
}: {
  icon: typeof Film;
  label: string;
  value: number | string;
  loading?: boolean;
  archive?: boolean;
}) {
  return (
    <Card size="sm" className={archive ? "border border-dashed border-line" : undefined}>
      <CardContent className="flex flex-col gap-1">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Icon className="size-3.5" /> {label}
        </p>
        <p className="text-2xl font-semibold tabular-nums">{loading ? "…" : value}</p>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div>
      <dd className="text-sm font-semibold tabular-nums">{value}</dd>
      <dt className="text-muted-foreground">{label}</dt>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted-foreground">{children}</p>;
}
