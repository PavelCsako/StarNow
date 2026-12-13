"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { askNotificationPermission } from "@/components/campaign/job-watcher";
import { ArrowRight, CheckCircle2, Circle, Loader2, Sparkles, Upload, Wand2 } from "lucide-react";
import { DEMO_NO_MONTAGE } from "@/lib/demo-role";
import { inDemo, supabase } from "@/lib/supabase";
import { listFiles } from "@/lib/storage";
import { daysUntil, formatDate, formatSeconds, formatTime } from "@/lib/format";
import { friendlyJobError } from "@/lib/job-error";
import { RENDER_PAYLOAD, startMontage } from "@/lib/start-montage";
import { clipAudience, LABELS, type Campaign, type Clip, type Job, type Platform, type Scene, type Snippet } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCampaign } from "@/components/campaign/campaign-context";
import { ArtistHero } from "./artist-hero";
import { ArtistResults } from "./artist-results";
import { CommunityCard, StoryDialog } from "./community-qr";

type Overview = {
  daysToRelease: number;
  songInStorage: boolean;
  footageInStorage: number;
  snippets: Snippet[];
  scenes: Pick<Scene, "id" | "destination">[];
  clips: Pick<Clip, "id" | "status" | "checks" | "audience">[];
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
    supabase.from("clips").select("*").eq("campaign_id", id),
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
  const [storyOpen, setStoryOpen] = useState(false);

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

  // Notificările de final (cu butonul „Vezi reel-urile”) le dă JobWatcher, montat în antetul secțiunii artistului.

  async function addJobs(types: ("analyze" | "render")[]) {
    if (!supabase || !campaign) return;
    if (await inDemo()) {
      toast(DEMO_NO_MONTAGE);
      return;
    }
    setBusy(true);
    if (types.length > 1) {
      // Montajul complet: analiza filmărilor, apoi reel-urile (lib/start-montage.ts).
      const error = await startMontage(campaign.id);
      if (error) {
        toast.error("Nu am putut porni montajul", { description: error });
        setBusy(false);
        return;
      }
      toast.success("Montajul a pornit", { description: "Primești o notificare când reel-urile sunt gata." });
    } else {
      askNotificationPermission(); // ca notificarea „Reel-urile sunt gata” să apară și când fereastra e în spate
      const type = types[0];
      const { error } = await supabase
        .from("jobs")
        .insert({ campaign_id: campaign.id, type, payload: type === "render" ? { ...RENDER_PAYLOAD } : {} });
      if (error) {
        toast.error("Nu am putut porni montajul", { description: "Încearcă din nou în câteva momente." });
        setBusy(false);
        return;
      }
      toast.success(`${JOB_LABEL[type]}: în coadă`);
    }
    setBusy(false);
    await load();
  }

  if (!campaign) return null;

  const lyricsLines = campaign.lyrics?.split("\n").filter((line) => line.trim()).length ?? 0;
  const until = data?.daysToRelease ?? null;
  const artistScenes = data?.scenes.filter((s) => s.destination === "artist").length ?? 0;
  const kitScenes = data?.scenes.filter((s) => s.destination === "kit").length ?? 0;
  const artistClips = data?.clips.filter((c) => clipAudience(c) === "artist") ?? [];
  const fanClips = (data?.clips.length ?? 0) - artistClips.length;
  const approvedClips = artistClips.filter((c) => c.status !== "draft").length;
  const jobRunning = activeJobs || busy;
  const footageReady = (data?.footageInStorage ?? 0) > 0 || (data?.scenes.length ?? 0) > 0;
  const songReady = Boolean(data?.songInStorage);
  const activeJob = data?.jobs.find((j) => j.status === "running") ?? data?.jobs.find((j) => j.status === "queued");
  const activeProgress =
    activeJob?.status === "running" && typeof activeJob.payload?.progress === "string" ? activeJob.payload.progress : null;
  const visibleJobs = data ? hideStaleFailures(data.jobs) : [];

  return (
    <>
      <MontageCta
        loading={!data}
        running={jobRunning}
        progress={activeProgress}
        footageReady={footageReady}
        songReady={songReady}
        onStart={() => void addJobs(["analyze", "render"])}
      />
      <ArtistHero onQr={() => setStoryOpen(true)} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex min-w-0 flex-col gap-4">
      <section className="flex flex-col gap-2">
        <p className="text-sm font-medium text-brand">Campania în lucru</p>
        <h2 className="font-heading">„{campaign.song_title}”</h2>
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
          title="Piesa și filmările"
          done={Boolean(data?.songInStorage && lyricsLines > 0)}
          href="/artist/campanie"
          action="Deschide"
        >
          <Line ok={data?.songInStorage}>{data?.songInStorage ? `Piesa e încărcată (${campaign.song_path})` : "Piesa nu e încărcată încă"}</Line>
          <Line ok={lyricsLines > 0}>{lyricsLines > 0 ? `Versuri: ${lyricsLines} rânduri` : "Lipsesc versurile"}</Line>
          <Line ok={(data?.footageInStorage ?? 0) > 0 || (data?.scenes.length ?? 0) > 0}>
            {data?.footageInStorage ? `${data.footageInStorage} filmări încărcate` : "Filmările sunt pe calculatorul de montaj"}
          </Line>
        </StepCard>

        <StepCard
          title="Snippeturi"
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
            {data?.clips.length
              ? `${artistClips.length} pentru tine · ${fanClips} pentru fan page-uri · ${approvedClips} aprobate`
              : "Niciun clip încă"}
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
      </div>
      {artist && <CommunityCard artistName={artist.name} onStory={() => setStoryOpen(true)} />}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Procesarea AI</CardTitle>
          <CardDescription>
            Ce face AI-ul acum: analiza filmărilor, montajul clipurilor și snippetul. Lista se actualizează singură.
          </CardDescription>
          {activeJobs && (
            <CardAction>
              <Loader2 className="size-4 animate-spin text-brand" aria-label="Se actualizează" />
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          {visibleJobs.length ? (
            <ul className="divide-y divide-line">
              {visibleJobs.map((job) => (
                <li key={job.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                  <Badge variant={JOB_STATUS[job.status].variant}>{JOB_STATUS[job.status].text}</Badge>
                  <span>{JOB_LABEL[job.type]}</span>
                  <span className="text-muted-foreground">{formatTime(job.created_at)}</span>
                  {job.status === "queued" && (
                    <span className="text-xs text-muted-foreground">urmează la rând</span>
                  )}
                  {/* worker-ul scrie unde a ajuns în jobs.payload.progress, de exemplu „clip 3/6 · lipsync” */}
                  {job.status !== "queued" && typeof job.payload?.progress === "string" && (
                    <span className="text-xs text-muted-foreground">{job.payload.progress}</span>
                  )}
                  {(job.status === "failed" || job.error) && (
                    <span className="w-full text-xs text-destructive">{friendlyJobError(job.error)}</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nicio procesare pornită pentru campania asta.</p>
          )}
        </CardContent>
      </Card>

      <p className="text-sm text-muted-foreground">
        Drop-uri trimise: {data?.drops ?? "…"} · Managerul trimite kitul fan page-urilor (zona Manager → Drop).
      </p>

      <ArtistResults />
      {artist && <StoryDialog artistName={artist.name} open={storyOpen} onOpenChange={setStoryOpen} />}
    </>
  );
}

/** Ascunde eșecurile mai vechi decât cel mai nou montaj reușit de același tip: nu mai contează. */
function hideStaleFailures(jobs: Job[]): Job[] {
  const newestDone = new Map<Job["type"], number>();
  for (const job of jobs) {
    if (job.status !== "done") continue;
    const at = Date.parse(job.created_at);
    if (!Number.isNaN(at) && at > (newestDone.get(job.type) ?? -Infinity)) newestDone.set(job.type, at);
  }
  return jobs.filter((job) => {
    if (job.status !== "failed") return true;
    const done = newestDone.get(job.type);
    return done === undefined || Date.parse(job.created_at) > done;
  });
}

/** Cardul mare de sus: pornește montajul, arată cum merge sau trimite la încărcarea filmărilor. */
function MontageCta({
  loading,
  running,
  progress,
  footageReady,
  songReady,
  onStart,
}: {
  loading: boolean;
  running: boolean;
  progress: string | null;
  footageReady: boolean;
  songReady: boolean;
  onStart: () => void;
}) {
  if (running) {
    return (
      <Card className="ring-brand/50" role="status" aria-live="polite">
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <Loader2 className="mt-1 size-6 shrink-0 animate-spin text-brand" aria-hidden />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-heading text-lg">Se montează reel-urile…</p>
              <p className="text-sm text-muted-foreground">
                {progress ?? "AI-ul analizează filmările. Primești o notificare când reel-urile sunt gata."}
              </p>
            </div>
          </div>
          <Button asChild size="lg" variant="outline">
            <Link href="/artist/noi">
              Vezi reel-urile pe măsură ce apar
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const ready = footageReady && songReady;
  return (
    <Card className="ring-brand/50">
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <Sparkles className="mt-1 size-6 shrink-0 text-brand" aria-hidden />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="font-heading text-lg">{ready || loading ? "Reel-urile campaniei" : "Încarcă filmările și piesa"}</p>
            <p className="text-sm text-muted-foreground">
              {ready || loading
                ? "AI-ul analizează filmările și montează reel-urile pentru contul tău și pentru fan page-uri. Durează câteva minute; primești o notificare când sunt gata."
                : !footageReady
                  ? "Urcă filmările din ziua de filmare, apoi AI-ul montează reel-urile pentru contul tău și pentru fan page-uri."
                  : "Mai lipsește piesa campaniei. După ce o încarci, AI-ul montează reel-urile."}
            </p>
          </div>
        </div>
        {ready || loading ? (
          <Button size="lg" disabled={loading} onClick={onStart}>
            <Wand2 data-icon="inline-start" />
            Generează reel-urile
          </Button>
        ) : (
          <Button asChild size="lg">
            <Link href="/artist/campanie">
              <Upload data-icon="inline-start" />
              {footageReady ? "Încarcă piesa" : "Încarcă filmările"}
            </Link>
          </Button>
        )}
      </CardContent>
    </Card>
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
    <Card size="sm" className={done ? "ring-brand/50" : undefined}>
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
