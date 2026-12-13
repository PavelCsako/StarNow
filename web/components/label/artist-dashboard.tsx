"use client";

import { artistImage, fallbackToOriginal } from "@/lib/artist-image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Clapperboard, ExternalLink, Users } from "lucide-react";
import { setLabelArtist } from "@/components/auth/use-artist-scope";
import { Button } from "@/components/ui/button";
import { formatCompact, formatDate, formatDay } from "@/lib/format";
import { FICTIONAL_PLATFORMS, MINUTES_SAVED_PER_VIDEO, VIDEO_KIND_LABEL, type FictionalArtistStats } from "@/lib/fictional";
import { friendlyError, NOT_CONNECTED, supabase } from "@/lib/supabase";
import { LABELS } from "@/lib/types";
import { AgesChart, FollowersChart, HoursChart, MonthlyViewsChart } from "./charts";
import { AccessPills, ArtistAvatar, ManagerAvatar, type AccessFlags, type RosterArtist } from "./roster";
import { BarList, ChartCard, DataTable, Delta, FictionalBadge, Legend, SplitBar, StatTile } from "./viz";
import { SERIES, VIZ, fmtInt, fmtPct, hourLabel, plural } from "./viz-theme";

// Dashboard-ul unui artist, pentru label. Sus: datele reale din StarNow (campaniile), separat de statisticile
// fictive (lib/fictional.ts), care poartă eticheta FICTIONAL_NOTE.

type RealCampaigns = { count: number; latest: { song_title: string; release_date: string } | null; error: string | null };

async function fetchRealCampaigns(artistId: string): Promise<RealCampaigns> {
  if (!supabase) return { count: 0, latest: null, error: NOT_CONNECTED };
  const { data, error } = await supabase
    .from("campaigns")
    .select("song_title, release_date, created_at")
    .eq("artist_id", artistId)
    .order("created_at", { ascending: false });
  if (error) return { count: 0, latest: null, error: friendlyError(error.message) };
  return { count: data.length, latest: data[0] ?? null, error: null };
}

const SPLIT = (official: number, fans: number) => [
  { ...SERIES.official, value: official },
  { ...SERIES.fans, value: fans },
];

export function ArtistDashboard({
  artist,
  stats,
  access,
  onBack,
  self = false,
}: {
  artist: RosterArtist;
  stats: FictionalArtistStats;
  access?: AccessFlags;
  onBack?: () => void;
  /** true = artistul își vede propriul dashboard (pe /artist): fără antetul și butoanele label-ului. */
  self?: boolean;
}) {
  const router = useRouter();
  const [real, setReal] = useState<RealCampaigns | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchRealCampaigns(artist.id).then((r) => {
      if (!cancelled) setReal(r);
    });
    return () => {
      cancelled = true;
    };
  }, [artist.id]);

  function open(path: "/artist" | "/manager") {
    setLabelArtist(artist.id);
    router.push(path);
  }

  const { totals } = stats;
  const fanShare = totals.views ? totals.fanViews / totals.views : 0;
  const best = stats.hours.indexOf(Math.max(...stats.hours));
  const platforms = [...FICTIONAL_PLATFORMS].sort((a, b) => stats.followers[b] - stats.followers[a]);
  const countries = [...stats.audience].sort((a, b) => (a.country === "Altele" ? 1 : b.country === "Altele" ? -1 : b.share - a.share));
  const topVideos = [...stats.videos].sort((a, b) => b.views - a.views).slice(0, 5);
  const fp = stats.fanPages;
  const decided = fp.approved + fp.rejected;

  return (
    <div className="flex flex-col gap-6">
      {onBack && (
        <Button variant="ghost" size="sm" onClick={onBack} className="self-start">
          <ArrowLeft /> Înapoi la portofoliu
        </Button>
      )}

      {/* Antetul: poza, numele, profilul și cele două zone în care label-ul poate intra în locul artistului */}
      {!self && (
      <section className="relative overflow-hidden rounded-[28px] border border-line bg-card p-5 sm:p-6">
        {artist.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={artistImage(artist.image_url, 256)} onError={fallbackToOriginal(artist.image_url)} alt="" aria-hidden className="pointer-events-none absolute inset-0 size-full scale-110 object-cover opacity-15 blur-2xl" />
        )}
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center">
          <ArtistAvatar artist={artist} size={128} className="ring-4 ring-role-label/70" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <p className="text-sm text-muted-foreground">{artist.label ?? "Global Records"}</p>
            <h1 className="font-heading font-semibold break-words">{artist.name}</h1>
            <div className="flex flex-wrap items-center gap-3">
              {artist.profile_url && (
                <a
                  href={artist.profile_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-role-label underline-offset-4 hover:underline"
                >
                  Profilul pe globalrecords.com <ExternalLink className="size-3.5" />
                </a>
              )}
              <AccessPills flags={access} />
              {access?.manager && (
                <span
                  className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-role-manager/40 bg-role-manager/10 py-0.5 pr-2.5 pl-0.5 text-xs"
                  title={access.manager.focus ?? undefined}
                >
                  <ManagerAvatar manager={access.manager} size={20} />
                  <span className="truncate">
                    Manager: <span className="font-medium">{access.manager.name}</span>
                    {access.manager.demo && <span className="text-muted-foreground"> · demo</span>}
                  </span>
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button onClick={() => open("/artist")} className="bg-role-artist text-black hover:bg-role-artist/85">
                <Clapperboard /> Deschide spațiul artistului
              </Button>
              <Button variant="outline" onClick={() => open("/manager")} className="border-role-manager/60 text-role-manager hover:bg-role-manager/10">
                <Users /> Fan page-urile lui {artist.name}
              </Button>
            </div>
          </div>
          {/* Datele reale, separate de cele fictive */}
          <div className="rounded-xl border border-brand/40 bg-background/60 p-4 md:w-72">
            <p className="flex items-center gap-2 text-xs font-medium tracking-wider text-brand uppercase">
              <span className="size-2 rounded-full bg-brand" aria-hidden /> Date reale din StarNow
            </p>
            {!real ? (
              <p className="mt-2 text-sm text-muted-foreground">Se încarcă…</p>
            ) : real.error ? (
              <p className="mt-2 text-sm text-destructive">{real.error}</p>
            ) : (
              <>
                <p className="mt-1 font-heading text-2xl font-semibold">În StarNow: {plural(real.count, "campanie", "campanii")}</p>
                <p className="text-sm text-muted-foreground">
                  {real.latest
                    ? `Ultima: „${real.latest.song_title}”, lansare ${formatDate(real.latest.release_date)}`
                    : "Încă nu are nicio campanie în StarNow."}
                </p>
              </>
            )}
          </div>
        </div>
      </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-2xl font-semibold">{self ? "Rezultatele tale, ultimele 12 luni" : "Ultimele 12 luni"}</h2>
        <FictionalBadge />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatTile label="Urmăritori" value={formatCompact(stats.totalFollowers)}>
          <Delta pct={stats.followersGrowthPct} period="în 30 de zile" />
        </StatTile>
        <StatTile label="Vizualizări" value={formatCompact(totals.views)} note="conturi oficiale și fan page-uri" />
        <StatTile label="Din fan page-uri" value={fmtPct(fanShare)} note="din vizualizări">
          <SplitBar parts={SPLIT(totals.views - totals.fanViews, totals.fanViews)} />
        </StatTile>
        <StatTile label="Clipuri publicate" value={fmtInt(totals.videos)} note={`în ${plural(stats.campaigns.length, "campanie", "campanii")}`} />
        <StatTile label="Engagement" value={fmtPct(stats.engagementRate, 1)} note="like-uri, comentarii și share-uri / vizualizări" />
        <StatTile label="Ore de editare economisite" value={`${fmtInt(totals.hoursSaved)} h`} note={`${fmtInt(totals.videos)} clipuri × ${MINUTES_SAVED_PER_VIDEO} min`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard
          className="lg:col-span-2"
          title="Vizualizări pe lună"
          subtitle="stivuite: conturi oficiale + fan page-uri"
          legend={<Legend items={[SERIES.official, SERIES.fans]} />}
          table={
            <DataTable
              head={["Luna", SERIES.official.label, SERIES.fans.label, "Total"]}
              rows={stats.monthly.map((m) => [m.label, fmtInt(m.official), fmtInt(m.fans), fmtInt(m.official + m.fans)])}
            />
          }
        >
          <MonthlyViewsChart data={stats.monthly} />
        </ChartCard>
        <ChartCard
          title="Urmăritori"
          subtitle="toate platformele, la final de lună"
          table={<DataTable head={["Luna", "Urmăritori"]} rows={stats.monthly.map((m) => [m.label, fmtInt(m.followers)])} />}
        >
          <FollowersChart data={stats.monthly} />
        </ChartCard>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <ChartCard title="Urmăritori pe platforme">
          <BarList
            label="Urmăritori pe platforme"
            labelWidth="5.5rem"
            rows={platforms.map((p) => ({ key: p, label: LABELS.platform[p], value: stats.followers[p], display: formatCompact(stats.followers[p]) }))}
          />
        </ChartCard>
        <ChartCard title="Publicul pe țări">
          <BarList
            label="Publicul pe țări"
            rows={countries.map((c) => ({ key: c.country, label: c.country, value: c.share, display: fmtPct(c.share) }))}
          />
        </ChartCard>
        <ChartCard title="Vârsta publicului" subtitle="ani">
          <AgesChart ages={stats.ages} />
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard
          className="lg:col-span-2"
          title="Când e activ publicul"
          subtitle="activitatea pe ore, față de vârful zilei"
          legend={
            <p className="flex items-center gap-2 text-base">
              <span className="inline-block size-3 rounded-[3px]" style={{ background: VIZ.gold }} aria-hidden />
              Cea mai bună oră: <b className="font-semibold">{hourLabel(best)}</b>
            </p>
          }
          table={<DataTable head={["Ora", "Activitate"]} rows={stats.hours.map((v, h) => [hourLabel(h), fmtPct(v)])} />}
        >
          <HoursChart hours={stats.hours} best={best} />
        </ChartCard>
        <ChartCard title="Fan page-uri" subtitle="de la descoperire la aprobare">
          <BarList
            label="Fan page-urile pe etape"
            labelWidth="7rem"
            rows={[
              { key: "d", label: "Descoperite", value: fp.discovered, display: fmtInt(fp.discovered), color: VIZ.goldRamp[0] },
              { key: "p", label: "În așteptare", value: fp.pending, display: fmtInt(fp.pending), color: VIZ.goldRamp[1] },
              { key: "a", label: "Aprobate", value: fp.approved, display: fmtInt(fp.approved), color: VIZ.goldRamp[2] },
              { key: "r", label: "Respinse", value: fp.rejected, display: fmtInt(fp.rejected), color: VIZ.muted },
            ]}
          />
          <p className="text-sm text-muted-foreground">
            {plural(fp.approved, "fan page aprobat postează", "fan page-uri aprobate postează")} din kit; {fmtInt(fp.pending)} așteaptă decizia
            managerului.{decided > 0 && ` Rata de aprobare: ${fmtPct(fp.approved / decided)}.`}
          </p>
        </ChartCard>
      </div>

      <ChartCard title="Campaniile" subtitle="cea mai recentă prima" legend={<Legend items={[SERIES.official, SERIES.fans]} />}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-left text-sm tabular-nums">
            <thead className="text-xs text-muted-foreground">
              <tr>
                {["Campania", "Lansare", "Filmări", "Clipuri", "Publicate", "Vizualizări", "% fani"].map((h, i) => (
                  <th key={h} className={i > 1 ? "px-3 py-2 text-right font-normal" : "py-2 pr-3 font-normal"}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stats.campaigns.map((c) => (
                <tr key={c.id} className="border-t border-line">
                  <td className="py-2.5 pr-3 font-medium">„{c.title}”</td>
                  <td className="py-2.5 pr-3">{formatDate(c.releaseDate)}</td>
                  <td className="px-3 py-2.5 text-right">
                    {c.rawFiles} <span className="text-muted-foreground">({c.rawMinutes} min)</span>
                  </td>
                  <td className="px-3 py-2.5 text-right">{c.clips}</td>
                  <td className="px-3 py-2.5 text-right">{c.published}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">{formatCompact(c.views)}</td>
                  <td className="px-3 py-2.5">
                    <div className="ml-auto flex w-28 items-center gap-2">
                      <SplitBar parts={SPLIT(c.views - c.fanViews, c.fanViews)} className="h-1" />
                      <span className="w-9 text-right">{fmtPct(c.views ? c.fanViews / c.views : 0)}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      <ChartCard title="Top 5 clipuri" subtitle="după vizualizări, din toate campaniile">
        <ol className="flex flex-col">
          {topVideos.map((v, i) => (
            <li key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-3 first:border-t-0 first:pt-0">
              <span className="w-6 font-heading text-xl text-muted-foreground">{i + 1}</span>
              <div className="min-w-0 flex-1 basis-56">
                <p className="truncate font-medium">{v.title}</p>
                <p className="text-sm text-muted-foreground">
                  {VIDEO_KIND_LABEL[v.kind]} · {LABELS.platform[v.platform]} · {formatDay(v.publishedAt, true)} · „{v.campaignTitle}”
                </p>
              </div>
              <span className="flex items-center gap-2 text-sm">
                <span className="size-2 rounded-full" style={{ background: v.postedBy === "fan" ? VIZ.fans : VIZ.official }} aria-hidden />
                {v.postedBy === "fan" ? v.fanHandle : "Cont oficial"}
              </span>
              <span className="w-24 text-right font-heading text-2xl font-semibold">{formatCompact(v.views)}</span>
            </li>
          ))}
        </ol>
      </ChartCard>
    </div>
  );
}
