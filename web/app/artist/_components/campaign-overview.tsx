"use client";

import Link from "next/link";
import { History } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Circle, Loader2, Sparkles, Wand2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { listFiles } from "@/lib/storage";
import { daysUntil, formatDate, formatSeconds, formatTime } from "@/lib/format";
import { LABELS, type Campaign, type Clip, type Job, type Platform, type Scene, type Snippet } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AUTH_REQUIRED, useAuth } from "@/components/auth/auth-provider";
import { useCampaign } from "@/components/campaign/campaign-context";

type Overview = {
  daysToRelease: number;
  songInStorage: boolean;
  footageInStorage: number;
  snippets: Snippet[];
  scenes: Pick<Scene, "id" | "destination">[];
  clips: Pick<Clip, "id" | "status">[];
  jobs: Job[];
  drops: number;
};

const JOB_LABEL = { analyze: "Analiza filmărilor", render: "Generarea clipurilor" } as const;
const JOB_STATUS = {
  queued: { text: "În coadă", variant: "outline" },
  running: { text: "Rulează", variant: "secondary" },
  done: { text: "Gata", variant: "default" },
  failed: { text: "Eșuat", variant: "destructive" },
} as const;

async function fetchOverview(campaign: Campaign): Promise<Overview | null> {
  if (!supabase) return null;
  const id = campaign.id;
  const [rawFiles, footage, snippets, scenes, clips, jobs, drops] = await Promise.all([
    listFiles("raw", id),
    listFiles("raw", `${id}/filmari`),
    supabase.from("snippets").select("*").eq("campaign_id", id).order("start_s"),
    supabase.from("scenes").select("id, destination").eq("campaign_id", id),
    supabase.from("clips").select("id, status").eq("campaign_id", id),
    supabase.from("jobs").select("*").eq("campaign_id", id).order("created_at", { ascending: false }).limit(6),
    supabase.from("drops").select("id", { count: "exact", head: true }).eq("campaign_id", id),
  ]);
  return {
    daysToRelease: daysUntil(campaign.release_date, new Date()),
    songInStorage: Boolean(campaign.song_path && rawFiles.some((f) => f.name === campaign.song_path)),
    footageInStorage: footage.length,
    snippets: (snippets.data ?? []) as Snippet[],
    scenes: (scenes.data ?? []) as Overview["scenes"],
    clips: (clips.data ?? []) as Overview["clips"],
    jobs: (jobs.data ?? []) as Job[],
    drops: drops.count ?? 0,
  };
}

export function CampaignOverview() {
  const { artist, campaign } = useCampaign();
  const [data, setData] = useState<Overview | null>(null);
  const [busy, setBusy] = useState(false);
  const lastJobsKey = useRef("");

  const load = useCallback(async () => {
    if (!campaign) return;
    const next = await fetchOverview(campaign);
    if (next) setData(next);
  }, [campaign]);

  useEffect(() => {
    if (!campaign) return;
    let cancelled = false;
    void fetchOverview(campaign).then((next) => {
      if (!cancelled && next) setData(next);
    });
    return () => {
      cancelled = true;
    };
  }, [campaign]);

  // Cât timp un job e în coadă sau rulează, verificăm la 5 secunde (tabela jobs nu e în Realtime).
  const activeJobs = data?.jobs.some((j) => j.status === "queued" || j.status === "running") ?? false;
  useEffect(() => {
    if (!activeJobs) return;
    const timer = window.setInterval(() => void load(), 5000);
    return () => window.clearInterval(timer);
  }, [activeJobs, load]);

  // Anunță când un job se termină.
  useEffect(() => {
    if (!data) return;
    const key = data.jobs.map((j) => `${j.id}:${j.status}`).join("|");
    if (lastJobsKey.current && key !== lastJobsKey.current) {
      for (const job of data.jobs) {
        if (!lastJobsKey.current.includes(`${job.id}:${job.status}`)) {
          if (job.status === "done") toast.success(`${JOB_LABEL[job.type]}: gata`);
          if (job.status === "failed") toast.error(`${JOB_LABEL[job.type]}: a eșuat`, { description: job.error ?? undefined });
        }
      }
    }
    lastJobsKey.current = key;
  }, [data]);

  async function addJobs(types: ("analyze" | "render")[]) {
    if (!supabase || !campaign) return;
    setBusy(true);
    // Câte un insert pe rând, ca `created_at` să păstreze ordinea (worker-ul ia joburile după created_at).
    for (const type of types) {
      const { error } = await supabase
        .from("jobs")
        .insert({ campaign_id: campaign.id, type, payload: type === "render" ? { max_clips: 6 } : {} });
      if (error) {
        toast.error("Nu am putut porni jobul", { description: error.message });
        setBusy(false);
        return;
      }
    }
    toast.success(types.length > 1 ? "Analiza și generarea clipurilor au intrat în coadă" : `${JOB_LABEL[types[0]]}: în coadă`);
    setBusy(false);
    await load();
  }

  if (!campaign) return null;

  const lyricsLines = campaign.lyrics?.split("\n").filter((line) => line.trim()).length ?? 0;
  const until = data?.daysToRelease ?? null;
  const artistScenes = data?.scenes.filter((s) => s.destination === "artist").length ?? 0;
  const kitScenes = data?.scenes.filter((s) => s.destination === "kit").length ?? 0;
  const approvedClips = data?.clips.filter((c) => c.status !== "draft").length ?? 0;
  const jobRunning = activeJobs || busy;

  return (
    <>
      <Welcome />
      <section className="flex flex-col gap-2">
        <p className="text-sm font-medium text-brand">{artist?.name ?? "Artist"}</p>
        <h1 className="text-3xl font-semibold sm:text-4xl">{campaign.song_title}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>
            Lansare: <b className="text-foreground">{formatDate(campaign.release_date)}</b>
            {until !== null && (until > 0 ? ` · în ${until} ${until === 1 ? "zi" : "zile"}` : until === 0 ? " · azi" : " · lansată")}
          </span>
          <span>·</span>
          <span>
            {campaign.days_before} zile înainte, {campaign.days_after} după
          </span>
          {campaign.platforms.map((p: Platform) => (
            <Badge key={p} variant="outline">
              {LABELS.platform[p]}
            </Badge>
          ))}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <StepCard
          title="1 · Piesa și filmările"
          done={Boolean(data?.songInStorage && lyricsLines > 0)}
          href="/artist/campanie"
          action="Deschide"
        >
          <Line ok={data?.songInStorage}>{data?.songInStorage ? `Piesa e încărcată (${campaign.song_path})` : "Piesa nu e încărcată încă"}</Line>
          <Line ok={lyricsLines > 0}>{lyricsLines > 0 ? `Versuri: ${lyricsLines} rânduri` : "Lipsesc versurile"}</Line>
          <Line ok={(data?.footageInStorage ?? 0) > 0 || (data?.scenes.length ?? 0) > 0}>
            {data?.footageInStorage ? `${data.footageInStorage} filmări în Storage` : "Filmările mari stau local, la worker"}
          </Line>
        </StepCard>

        <StepCard
          title="2 · Snippeturi"
          done={(data?.snippets.length ?? 0) >= 3}
          href="/artist/snippeturi"
          action="Marchează"
        >
          {data?.snippets.length ? (
            <div className="flex flex-wrap gap-1.5">
              {data.snippets.map((s) => (
                <Badge key={s.id} variant="secondary">
                  {LABELS.snippet[s.type]} · {formatSeconds(Number(s.start_s), 0)}–{formatSeconds(Number(s.end_s), 0)}
                </Badge>
              ))}
            </div>
          ) : (
            <Line ok={false}>Niciun snippet marcat (recomandat: 3–4)</Line>
          )}
        </StepCard>

        <StepCard title="Analiza AI a filmărilor" done={(data?.scenes.length ?? 0) > 0}>
          <Line ok={(data?.scenes.length ?? 0) > 0}>
            {data?.scenes.length
              ? `${data.scenes.length} scene: ${artistScenes} pentru artist, ${kitScenes} pentru kit`
              : "Nicio scenă încă"}
          </Line>
          <p className="text-xs text-muted-foreground">
            Scene, energie 1–5, tip (close-up, dans, behind the scenes, blooper), potrivire cu snippeturile.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button size="sm" variant="outline" disabled={jobRunning} onClick={() => addJobs(["analyze"])}>
              <Sparkles data-icon="inline-start" />
              Analizează filmările
            </Button>
          </div>
        </StepCard>

        <StepCard title="Clipurile 9:16" done={(data?.clips.length ?? 0) > 0} href="/artist/clipuri" action="Vezi clipurile">
          <Line ok={(data?.clips.length ?? 0) > 0}>
            {data?.clips.length ? `${data.clips.length} clipuri · ${approvedClips} aprobate` : "Niciun clip încă"}
          </Line>
          <p className="text-xs text-muted-foreground">Cu și fără piesă, subtitrări pe cuvânt, caption, hashtag-uri și hook-uri.</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button size="sm" variant="outline" disabled={jobRunning || !data?.snippets.length} onClick={() => addJobs(["render"])}>
              <Wand2 data-icon="inline-start" />
              Generează clipurile
            </Button>
            <Button size="sm" disabled={jobRunning || !data?.snippets.length} onClick={() => addJobs(["analyze", "render"])}>
              Analiză + clipuri
            </Button>
          </div>
        </StepCard>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Joburile AI</CardTitle>
          <CardDescription>
            Le ia worker-ul (<code>python main.py</code>) la fiecare 5 secunde. În demo, filmările se citesc de pe laptopul cu
            worker-ul, din <code>worker/input/{campaign.id}/</code>.
          </CardDescription>
          {activeJobs && (
            <CardAction>
              <Loader2 className="size-4 animate-spin text-brand" aria-label="Se actualizează" />
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          {data?.jobs.length ? (
            <ul className="divide-y divide-line">
              {data.jobs.map((job) => (
                <li key={job.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                  <Badge variant={JOB_STATUS[job.status].variant}>{JOB_STATUS[job.status].text}</Badge>
                  <span>{JOB_LABEL[job.type]}</span>
                  <span className="text-muted-foreground">{formatTime(job.created_at)}</span>
                  {job.status === "queued" && (
                    <span className="text-xs text-muted-foreground">așteaptă worker-ul</span>
                  )}
                  {/* worker-ul scrie unde a ajuns în jobs.payload.progress, de exemplu „clip 3/6 · lipsync” */}
                  {job.status !== "queued" && typeof job.payload?.progress === "string" && (
                    <span className="text-xs text-muted-foreground">{job.payload.progress}</span>
                  )}
                  {job.error && <span className="w-full text-xs text-destructive">{job.error}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Niciun job pornit pentru campania asta.</p>
          )}
        </CardContent>
      </Card>

      <p className="text-sm text-muted-foreground">
        Drop-uri trimise: {data?.drops ?? "…"} · Managerul trimite kitul fan page-urilor (zona Manager → Drop).
      </p>
    </>
  );
}

function StepCard({
  title,
  done,
  href,
  action,
  children,
}: {
  title: string;
  done: boolean;
  href?: string;
  action?: string;
  children: React.ReactNode;
}) {
  return (
    <Card size="sm" className={done ? "ring-brand/40" : undefined}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {done ? <CheckCircle2 className="size-4 text-brand" /> : <Circle className="size-4 text-muted-foreground" />}
          {title}
        </CardTitle>
        {href && action && (
          <CardAction>
            <Button asChild size="xs" variant="ghost">
              <Link href={href}>{action} →</Link>
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-1.5">{children}</CardContent>
    </Card>
  );
}

function Line({ ok, children }: { ok: boolean | undefined; children: React.ReactNode }) {
  return <p className={ok ? "text-sm" : "text-sm text-muted-foreground"}>{children}</p>;
}

// Arată ce artist a fost recunoscut din codul de acces (profiles.artist_id) sau că label-ul privește artistul ales.
function Welcome() {
  const { artist } = useCampaign();
  const { profile } = useAuth();
  if (!artist) return null;
  const viaCode = AUTH_REQUIRED && profile?.role === "artist";
  const initials = artist.name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <Card className="ring-role-artist/40">
      <CardContent className="flex flex-wrap items-center gap-4">
        <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-lg font-semibold ring-2 ring-role-artist/60">
          {artist.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={artist.image_url} alt="" className="size-full object-cover" />
          ) : (
            initials
          )}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="font-heading text-xl font-semibold">Bun venit, {artist.name}</h2>
          <p className="text-sm text-muted-foreground">
            {viaCode ? "Conectată cu codul de acces" : "Vizualizare label"}
            {" · aici sunt campaniile și videoclipurile tale."}
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/artist/istoric">
            <History data-icon="inline-start" />
            Istoricul videoclipurilor
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
