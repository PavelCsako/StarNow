"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Search } from "lucide-react";
import { AUTH_REQUIRED, useAuth } from "@/components/auth/auth-provider";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { adminFetch, type Account } from "@/lib/accounts";
import { fictionalStats, type FictionalArtistStats } from "@/lib/fictional";
import { formatCompact } from "@/lib/format";
import { fetchManagers, type ManagerWithArtists } from "@/lib/managers";
import { friendlyError, NOT_CONNECTED, supabase } from "@/lib/supabase";
import { ArtistDashboard } from "./artist-dashboard";
import { MonthlyViewsChart, TopArtistsChart, type ArtistRow, type MonthPoint } from "./charts";
import { RosterGrid, accessByArtist, type RosterArtist } from "./roster";
import { ChartCard, DataTable, FictionalBadge, Legend, SplitBar, StatTile } from "./viz";
import { SERIES, fmtInt, fmtPct, plural } from "./viz-theme";

// /label → Portofoliu: cifrele întregului roster Global Records, grila artiștilor și dashboard-ul fiecăruia.
// Artistul deschis stă în adresă (/label#inna), ca linkul să poată fi trimis sau redeschis.

type Loaded = { artists: RosterArtist[]; accounts: Account[]; managers: ManagerWithArtists[]; error: string | null };

async function fetchPortfolio(withAccounts: boolean): Promise<Loaded> {
  if (!supabase) return { artists: [], accounts: [], managers: [], error: NOT_CONNECTED };
  // Managerii sunt publici; fără tabelele lor (auth.sql nerulat) lista e goală și nu arătăm nimic.
  const [res, mgr] = await Promise.all([
    supabase.from("artists").select("id, name, slug, image_url, profile_url, label").not("slug", "is", null).order("name"),
    fetchManagers(),
  ]);
  let accounts: Account[] = [];
  if (withAccounts) {
    try {
      accounts = (await adminFetch<{ accounts: Account[] }>("/api/admin/accounts")).accounts;
    } catch {
      // fără lista de conturi: grila arată doar artiștii
    }
  }
  const error = res.error ? (/column|schema cache/i.test(res.error.message) ? "Lista artiștilor nu e pregătită încă. Încearcă din nou în câteva momente." : friendlyError(res.error.message)) : null;
  return { artists: (res.data ?? []) as RosterArtist[], accounts, managers: mgr.managers, error };
}

// Hash-ul din adresă ca „store”: replaceState nu declanșează hashchange, așa că anunțăm noi schimbarea.
const HASH_EVENT = "starnow:label-hash";

function subscribeHash(onChange: () => void) {
  const nav = (window as unknown as { navigation?: EventTarget }).navigation;
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  window.addEventListener(HASH_EVENT, onChange);
  nav?.addEventListener("currententrychange", onChange); // linkul „Portofoliu” din antet (pushState)
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(HASH_EVENT, onChange);
    nav?.removeEventListener("currententrychange", onChange);
  };
}

function readHash(): string {
  const raw = window.location.hash.slice(1);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function writeHash(slug: string | null) {
  const { pathname, search } = window.location;
  window.history.replaceState(null, "", slug ? `${pathname}${search}#${encodeURIComponent(slug)}` : `${pathname}${search}`);
  window.dispatchEvent(new Event(HASH_EVENT));
}

export function Portfolio() {
  const { session } = useAuth();
  const withAccounts = AUTH_REQUIRED && Boolean(session);
  const [data, setData] = useState<Loaded | null>(null);
  const [query, setQuery] = useState("");
  const slug = useSyncExternalStore(subscribeHash, readHash, () => "");
  const lastScroll = useRef(0);

  useEffect(() => {
    let cancelled = false;
    void fetchPortfolio(withAccounts).then((d) => {
      if (!cancelled) setData(d);
    });
    return () => {
      cancelled = true;
    };
  }, [withAccounts]);

  const artists = useMemo(() => data?.artists ?? [], [data]);
  const access = useMemo(() => accessByArtist(data?.accounts ?? [], data?.managers ?? []), [data]);
  // Cifrele fictive se calculează doar în browser, după ce s-a încărcat roster-ul.
  const stats = useMemo(() => new Map(artists.map((a) => [a.id, fictionalStats(a)])), [artists]);

  function openArtist(id: string) {
    const artist = artists.find((a) => a.id === id);
    if (!artist?.slug) return;
    lastScroll.current = window.scrollY;
    writeHash(artist.slug);
    window.scrollTo({ top: 0 });
  }

  function backToPortfolio() {
    writeHash(null);
    const y = lastScroll.current;
    requestAnimationFrame(() => window.scrollTo({ top: y }));
  }

  if (!data) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-72" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          <Skeleton className="col-span-2 h-36" />
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  const selected = slug ? artists.find((a) => a.slug === slug) : undefined;
  const selectedStats = selected && stats.get(selected.id);
  if (selected && selectedStats) {
    return <ArtistDashboard key={selected.id} artist={selected} stats={selectedStats} access={access.get(selected.id)} onBack={backToPortfolio} />;
  }

  const q = query.trim().toLowerCase();
  const visible = q ? artists.filter((a) => a.name.toLowerCase().includes(q)) : artists;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading">Artiștii Global Records</h1>
          <p className="text-muted-foreground">{plural(artists.length, "artist", "artiști")} · ultimele 12 luni</p>
        </div>
        <FictionalBadge />
      </div>

      {data.error && <p className="rounded-xl border border-destructive/50 bg-card p-4 text-sm text-destructive">{data.error}</p>}
      {slug && !selected && (
        <p className="rounded-[20px] border border-line bg-card p-4 text-sm text-muted-foreground">Nu am găsit artistul „{slug}” în roster.</p>
      )}

      {artists.length > 0 && <Overview artists={artists} stats={stats} onPick={openArtist} />}

      <section className="flex flex-col gap-4 rounded-[20px] border border-line bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-2xl font-semibold">Artiștii</h2>
            <p className="text-sm text-muted-foreground">Apasă pe un artist ca să-i vezi dashboard-ul.</p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Caută un artist" className="pl-8" aria-label="Caută un artist" />
          </div>
        </div>
        {visible.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {artists.length ? "Niciun artist găsit." : "Roster-ul e gol. Îl poți actualiza din Acces → „Actualizează lista”."}
          </p>
        ) : (
          <RosterGrid artists={visible} access={access} onPick={(a) => openArtist(a.id)} hint={() => "Deschide dashboard-ul"} />
        )}
      </section>
    </div>
  );
}

function Overview({
  artists,
  stats,
  onPick,
}: {
  artists: RosterArtist[];
  stats: Map<string, FictionalArtistStats>;
  onPick: (id: string) => void;
}) {
  const all = artists.map((a) => stats.get(a.id)).filter((s): s is FictionalArtistStats => Boolean(s));
  const sum = (pick: (s: FictionalArtistStats) => number) => all.reduce((total, s) => total + pick(s), 0);
  const views = sum((s) => s.totals.views);
  const fanViews = sum((s) => s.totals.fanViews);
  const videos = sum((s) => s.totals.videos);
  const hoursSaved = sum((s) => s.totals.hoursSaved);
  // Toți artiștii au aceleași 12 luni (aceeași zi de referință), deci lunile se adună pe poziție.
  const monthly: MonthPoint[] = (all[0]?.monthly ?? []).map((m, i) => ({
    month: m.month,
    label: m.label,
    official: sum((s) => s.monthly[i]?.official ?? 0),
    fans: sum((s) => s.monthly[i]?.fans ?? 0),
  }));
  const top: ArtistRow[] = artists
    .map((a) => {
      const s = stats.get(a.id);
      const total = s?.totals.views ?? 0;
      const fans = s?.totals.fanViews ?? 0;
      return { id: a.id, name: a.name, official: total - fans, fans, total };
    })
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <StatTile hero className="col-span-2 border-role-label/40" label="Vizualizări în ultimele 12 luni" value={formatCompact(views)}>
          <SplitBar
            parts={[
              { ...SERIES.official, value: views - fanViews },
              { ...SERIES.fans, value: fanViews },
            ]}
          />
          <Legend
            className="text-xs"
            items={[
              { ...SERIES.official, value: fmtPct(views ? (views - fanViews) / views : 0) },
              { ...SERIES.fans, value: fmtPct(views ? fanViews / views : 0) },
            ]}
          />
        </StatTile>
        <StatTile label="Din fan page-uri" value={fmtPct(views ? fanViews / views : 0)} note="din reach" />
        <StatTile label="Clipuri publicate" value={fmtInt(videos)} note="toate campaniile" />
        <StatTile label="Ore economisite" value={`${fmtInt(hoursSaved)} h`} note="de editare" />
        <StatTile real label="Artiști" value={fmtInt(artists.length)} note="în roster" />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <ChartCard
          className="lg:col-span-2"
          title="Top 10 artiști"
          subtitle="după vizualizări · apasă pe o bară"
          legend={<Legend items={[SERIES.official, SERIES.fans]} />}
          table={
            <DataTable
              head={["Artist", SERIES.official.label, SERIES.fans.label, "Total"]}
              rows={top.map((r) => [r.name, fmtInt(r.official), fmtInt(r.fans), fmtInt(r.total)])}
            />
          }
        >
          <TopArtistsChart rows={top} onPick={onPick} />
        </ChartCard>
        <ChartCard
          className="lg:col-span-3"
          title="Vizualizări pe lună, tot roster-ul"
          subtitle="stivuite: conturi oficiale + fan page-uri"
          legend={<Legend items={[SERIES.official, SERIES.fans]} />}
          table={
            <DataTable
              head={["Luna", SERIES.official.label, SERIES.fans.label, "Total"]}
              rows={monthly.map((m) => [m.label, fmtInt(m.official), fmtInt(m.fans), fmtInt(m.official + m.fans)])}
            />
          }
        >
          <MonthlyViewsChart data={monthly} height={348} />
        </ChartCard>
      </div>
    </>
  );
}
