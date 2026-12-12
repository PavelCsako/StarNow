"use client";

import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { supabaseConfigured } from "@/lib/supabase";
import { KpiTile } from "./kpi-tile";
import { MINUTES_SAVED_PER_CLIP, VALUE_PER_FAN_POST_USD, computeMetrics } from "./metrics";
import { FAN_COLOR, OFFICIAL_COLOR, ReachChart } from "./reach-chart";
import { SimulateButton } from "./simulate-button";
import { TopFanClips } from "./top-fan-clips";
import { useDashboard } from "./use-dashboard";

const fmt = (n: number) => n.toLocaleString("ro-RO");
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

// Ecranul 5: KPI-urile campaniei, la zi prin Realtime. Gândit pentru proiector (cifre mari, contrast mare).
export function DashboardScreen() {
  const { data, campaignTitle, connected, error } = useDashboard();
  const m = useMemo(() => (data ? computeMetrics(data) : null), [data]);

  if (!supabaseConfigured) {
    return (
      <p className="rounded-lg border border-line bg-card p-4 text-sm text-muted-foreground">
        Lipsesc cheile Supabase din <code>web/.env.local</code>.
      </p>
    );
  }

  const reachTotal = m ? m.reachOfficial + m.reachFans : 0;
  const approvedPages = (data?.fanPages ?? []).filter((p) => p.status === "approved");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-heading text-4xl font-semibold">Dashboard</h1>
          {campaignTitle && <p className="text-muted-foreground">Campania „{campaignTitle}”</p>}
        </div>
        <div className="flex items-center gap-2">
          <SimulateButton fanPages={approvedPages} />
          <Badge variant="outline" className={connected ? "border-brand text-brand" : "text-muted-foreground"}>
            {connected ? "● Conectat" : "Se conectează…"}
          </Badge>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-destructive/50 p-3 text-sm text-destructive">
          Nu pot citi statisticile: {error}
        </p>
      )}

      {!m && (
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      )}

      {m && (
        <>
          {/* Cifrele cu care se deschide demo-ul */}
          <div className="grid gap-4 md:grid-cols-3">
            <KpiTile label="Reach total" value={fmt(reachTotal)} note="vizualizări, toate platformele" hero>
              <div className="mt-2 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
                <div style={{ flexGrow: m.reachOfficial, background: OFFICIAL_COLOR }} />
                <div style={{ flexGrow: m.reachFans, background: FAN_COLOR }} />
              </div>
              <p className="text-sm">
                Cont oficial <b className="tabular-nums">{pct(m.reachOfficial, reachTotal)}%</b> · Fan page-uri{" "}
                <b className="tabular-nums">{pct(m.reachFans, reachTotal)}%</b>
              </p>
            </KpiTile>
            <KpiTile
              label="Valoarea echivalentă a promovării"
              value={`${fmt(m.equivalentValueUsd)} $`}
              note={`${fmt(m.fanPosts)} postări de fani × ${VALUE_PER_FAN_POST_USD} $ · estimare, NPR 2026`}
              hero
            />
            <KpiTile
              label="Ore economisite"
              value={`${m.hoursSaved.toLocaleString("ro-RO", { maximumFractionDigits: 1 })} h`}
              note={`${m.renderedClips} clipuri randate × ${MINUTES_SAVED_PER_CLIP} min · ipoteză`}
              hero
            />
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <KpiTile label="Vizualizări" value={fmt(m.views)} />
            <KpiTile label="Like-uri" value={fmt(m.likes)} />
            <KpiTile label="Comentarii" value={fmt(m.comments)} />
            <KpiTile label="Share-uri" value={fmt(m.shares)} />
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <KpiTile label="Folosiri ale sunetului oficial" value={fmt(m.soundUses)} />
            <KpiTile
              label="Fan page-uri active"
              value={`${m.pages.posted} / ${m.pages.approved}`}
              note={`au postat · ${m.pages.downloaded} au descărcat kitul`}
            />
            <KpiTile
              label="Cel mai bun snippet"
              value={m.bestSnippet?.name ?? "–"}
              note={
                m.bestSnippet
                  ? `${fmt(m.bestSnippet.views)} vizualizări · ${Math.round(m.bestSnippet.sharePct * 100)}% din reach-ul oficial`
                  : "Încă nu sunt statistici legate de snippeturi"
              }
            />
            <KpiTile
              label="Programat vs. publicat"
              value={`${m.schedule.published} / ${m.schedule.total}`}
              note="postări publicate din cele programate"
            >
              <Progress
                value={pct(m.schedule.published, m.schedule.total)}
                aria-label="Postări publicate din cele programate"
                className="mt-1 h-2.5 [&>div]:bg-brand"
              />
            </KpiTile>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <ReachChart daily={m.daily} />
            </div>
            <TopFanClips posts={m.topFanPosts} />
          </div>
        </>
      )}
    </div>
  );
}
