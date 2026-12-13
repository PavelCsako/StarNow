"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeftRight, ArrowRight, Download, Loader2, Sparkles, Trash2, Upload, Wand2 } from "lucide-react";
import { adminFetch } from "@/lib/accounts";
import { fetchMontageReadiness, startMontage, type MontageReadiness } from "@/lib/start-montage";
import { supabase } from "@/lib/supabase";
import { clipAudience, type ClipAudience } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCampaign } from "@/components/campaign/campaign-context";
import { fetchClips } from "../../clipuri/_components/clip-board";
import {
  checksOf,
  ClipVideo,
  downloadUrl,
  kindLabel,
  saveClipAudience,
  ScoreBadge,
  styleLabel,
  type ClipRow,
} from "../../clipuri/_components/clip-shared";

// Reel-urile din ultimul montaj al campaniei, gata de văzut, descărcat sau mutat între contul tău și fan page-uri.
// Doar reel-urile montate de AI (au un stil de montaj în checks.stil); reel-urile alese de mână
// pentru demo (checks.demo_reel) rămân doar în „Toate clipurile”.

// Clipurile făcute la cel mult 15 minute de cel mai nou sunt din același montaj.
const BATCH_WINDOW_MS = 15 * 60 * 1000;
// Cât timp se montează, aducem clipurile noi la 4 secunde; altfel doar verificăm dacă a pornit un montaj.
const ACTIVE_POLL_MS = 4000;
const IDLE_POLL_MS = 8000;

type ActiveJob = { active: boolean; progress: string | null };

async function fetchActiveJob(campaignId: string): Promise<ActiveJob> {
  if (!supabase) return { active: false, progress: null };
  const { data, error } = await supabase
    .from("jobs")
    .select("id, status, payload")
    .eq("campaign_id", campaignId)
    .in("status", ["queued", "running"])
    .order("created_at", { ascending: false })
    .limit(1);
  if (error || !data?.length) return { active: false, progress: null };
  const job = data[0] as { status: string; payload: Record<string, unknown> | null };
  const progress = job.status === "running" && typeof job.payload?.progress === "string" ? job.payload.progress : null;
  return { active: true, progress };
}

const DATE_FORMAT = new Intl.DateTimeFormat("ro-RO", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

function isAiEdited(clip: ClipRow): boolean {
  return typeof checksOf(clip).stil === "string";
}

function byScore(a: ClipRow, b: ClipRow): number {
  return (b.potential_score ?? -1) - (a.potential_score ?? -1);
}

export function NewReels() {
  const { campaign } = useCampaign();
  const [clips, setClips] = useState<ClipRow[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [job, setJob] = useState<ActiveJob>({ active: false, progress: null });
  const [readiness, setReadiness] = useState<MontageReadiness | null>(null);
  const [starting, setStarting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  async function clearGenerated() {
    if (!campaign) return;
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setClearing(true);
    try {
      const res = await adminFetch<{ removed: number }>("/api/clips/generated", {
        method: "DELETE",
        body: JSON.stringify({ campaignId: campaign.id }),
      });
      setClips((list) =>
        list ? list.filter((c) => typeof (c.checks as Record<string, unknown> | null)?.stil !== "string") : list,
      );
      toast.success(res.removed ? `Am șters ${res.removed} reel-uri` : "Nu era niciun reel de șters");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Nu am putut șterge reel-urile. Încearcă din nou.");
    } finally {
      setClearing(false);
      setConfirmClear(false);
    }
  }

  useEffect(() => {
    if (!campaign) return;
    let cancelled = false;
    void fetchClips(campaign.id).then((result) => {
      if (cancelled) return;
      if ("error" in result) setLoadError(result.error);
      else {
        setClips(result);
        setLoadError(null);
      }
    });
    void fetchActiveJob(campaign.id).then((next) => {
      if (!cancelled) setJob(next);
    });
    void fetchMontageReadiness(campaign).then((next) => {
      if (!cancelled) setReadiness(next);
    });
    return () => {
      cancelled = true;
    };
  }, [campaign]);

  // Cât timp se montează: clipuri + stare la 4 secunde, ca reel-urile să apară pe rând.
  // Altfel: o verificare ușoară la 8 secunde, ca să prindem un montaj pornit între timp.
  const active = job.active;
  useEffect(() => {
    if (!campaign) return;
    let cancelled = false;
    const tick = () => {
      if (!active) {
        void fetchActiveJob(campaign.id).then((next) => {
          if (!cancelled && next.active) setJob(next);
        });
        return;
      }
      void Promise.all([fetchClips(campaign.id), fetchActiveJob(campaign.id)]).then(([result, next]) => {
        if (cancelled) return;
        if (!("error" in result)) setClips(result);
        setJob(next);
        if (!next.active) {
          // Montajul s-a terminat: o ultimă citire, ca să prindem și ultimul reel.
          void fetchClips(campaign.id).then((last) => {
            if (!cancelled && !("error" in last)) setClips(last);
          });
        }
      });
    };
    const timer = window.setInterval(tick, active ? ACTIVE_POLL_MS : IDLE_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [campaign, active]);

  const patchLocal = useCallback((id: string, patch: Partial<ClipRow>) => {
    setClips((list) => list?.map((c) => (c.id === id ? { ...c, ...patch } : c)) ?? null);
  }, []);

  async function moveClip(clip: ClipRow, next: ClipAudience) {
    const before = { audience: clip.audience, checks: clip.checks };
    patchLocal(clip.id, { audience: next, checks: { ...(clip.checks ?? {}), audience: next } });
    const error = await saveClipAudience(clip, next);
    if (error) {
      patchLocal(clip.id, before);
      toast.error("Nu am putut muta reel-ul", { description: error });
      return;
    }
    toast.success(next === "fan" ? "Reel-ul pleacă la fan page-uri" : "Reel-ul e acum pe contul tău");
  }

  async function launchMontage() {
    if (!campaign) return;
    setStarting(true);
    const error = await startMontage(campaign.id);
    setStarting(false);
    if (error) {
      toast.error("Nu am putut porni montajul", { description: error });
      return;
    }
    toast.success("Montajul a pornit. Primești o notificare când reel-urile sunt gata.");
    setJob({ active: true, progress: null });
  }

  const batch = useMemo(() => {
    const edited = clips?.filter(isAiEdited) ?? [];
    if (!edited.length) return null;
    const times = edited.map((c) => Date.parse(c.created_at)).filter((t) => !Number.isNaN(t));
    if (times.length === 0) return null;
    const newest = Math.max(...times);
    const recent = edited.filter((c) => newest - Date.parse(c.created_at) <= BATCH_WINDOW_MS).sort(byScore);
    return {
      when: DATE_FORMAT.format(new Date(newest)),
      artist: recent.filter((c) => clipAudience(c) === "artist"),
      fan: recent.filter((c) => clipAudience(c) === "fan"),
    };
  }, [clips]);

  if (!campaign) return null;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading">Reel-uri noi</h1>
          <p className="text-sm text-muted-foreground">
            {clips === null && !loadError
              ? "Se încarcă…"
              : batch
                ? `Ultimul montaj: ${batch.when} · ${batch.artist.length + batch.fan.length} reel-uri`
                : "Încă nu ai niciun montaj pentru campania asta."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {batch && !job.active && (
            <Button
              size="sm"
              variant={confirmClear ? "destructive" : "outline"}
              disabled={clearing}
              onClick={() => void clearGenerated()}
              onBlur={() => setConfirmClear(false)}
            >
              {clearing ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Trash2 data-icon="inline-start" />}
              {confirmClear ? "Sigur? Apasă din nou" : "Șterge reel-urile generate"}
            </Button>
          )}
        <Button asChild size="sm" variant="outline">
          <Link href="/artist/clipuri">
            Toate clipurile
            <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
        </div>
      </header>

      {job.active && (
        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[20px] border border-brand/40 bg-brand/10 px-4 py-3 text-sm"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="size-4 shrink-0 animate-spin text-brand" aria-hidden />
          <span className="font-medium">Se montează reel-urile…</span>
          {job.progress && <span className="text-xs text-muted-foreground">{job.progress}</span>}
          <span className="text-xs text-muted-foreground sm:ml-auto">Apar aici pe rând, pe măsură ce sunt gata.</span>
        </div>
      )}

      {loadError ? (
        <p className="rounded-xl border border-destructive/50 bg-card p-4 text-sm text-destructive">
          Nu am putut citi reel-urile: {loadError}
        </p>
      ) : clips === null ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="aspect-[9/16] animate-pulse rounded-[20px] bg-muted" />
          ))}
        </div>
      ) : !batch ? (
        <EmptyState
          rendering={job.active}
          readiness={readiness}
          starting={starting}
          onStart={() => void launchMontage()}
        />
      ) : (
        <>
          <ReelSection
            title="Pentru contul tău"
            hint="Montaje lustruite, câte unul din fiecare tip (POV, teaser, challenge, countdown), cu hook-ul principal și fără probleme la verificări."
            empty="Niciun reel din ultimul montaj pe contul tău. Poți lua unul de la fan page-uri."
            clips={batch.artist}
            onMove={(clip, next) => void moveClip(clip, next)}
          />
          <ReelSection
            title="Pentru fan page-uri"
            fan
            hint="Variante scurte, bune de reluat, pe alt fragment din piesă, cu alt hook și efecte puternice: drop, explozii, glitch, pe beat."
            empty="Niciun reel din ultimul montaj pentru fan page-uri. Poți da unul mai departe de pe contul tău."
            clips={batch.fan}
            onMove={(clip, next) => void moveClip(clip, next)}
          />
        </>
      )}
    </div>
  );
}

function EmptyState({
  rendering,
  readiness,
  starting,
  onStart,
}: {
  rendering: boolean;
  readiness: MontageReadiness | null;
  starting: boolean;
  onStart: () => void;
}) {
  const ready = readiness ? readiness.footage && readiness.song : null;
  return (
    <div className="flex flex-col items-center gap-3 rounded-[20px] border border-line bg-card px-6 py-10 text-center">
      <Sparkles className="size-8 text-brand" aria-hidden />
      {rendering ? (
        <>
          <p className="font-medium">Primele reel-uri sunt pe drum</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Le aducem aici imediat ce sunt gata. Poți rămâne pe pagină sau te anunțăm când s-a terminat montajul.
          </p>
        </>
      ) : (
        <>
          <p className="font-medium">Niciun reel nou încă</p>
          <p className="max-w-md text-sm text-muted-foreground">
            {ready === false
              ? readiness?.footage
                ? "Mai lipsește piesa campaniei. După ce o încarci, AI-ul montează reel-urile."
                : "Urcă filmările din ziua de filmare, iar AI-ul îți face reel-urile pentru contul tău și pentru fan page-uri."
              : "AI-ul analizează filmările și montează reel-urile pentru contul tău și pentru fan page-uri. Durează câteva minute; primești o notificare când sunt gata."}
          </p>
          {ready === false ? (
            <Button asChild>
              <Link href="/artist/campanie">
                <Upload data-icon="inline-start" />
                {readiness?.footage ? "Încarcă piesa" : "Încarcă filmările"}
              </Link>
            </Button>
          ) : (
            <Button disabled={ready === null || starting} onClick={onStart}>
              {starting ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Wand2 data-icon="inline-start" />}
              Generează reel-urile
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function ReelSection({
  title,
  hint,
  fan,
  empty,
  clips,
  onMove,
}: {
  title: string;
  hint: string;
  fan?: boolean;
  empty: string;
  clips: ClipRow[];
  onMove: (clip: ClipRow, next: ClipAudience) => void;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 font-heading text-lg">
        {title}
        <span
          className={cn(
            "rounded-full px-2 text-xs tabular-nums",
            fan ? "bg-fan/15 text-fan" : "bg-brand/15 text-foreground",
          )}
        >
          {clips.length}
        </span>
      </h2>
      <p className="-mt-1 max-w-3xl text-sm text-muted-foreground">{hint}</p>
      {clips.length === 0 ? (
        <p className="rounded-[20px] border border-line bg-card p-4 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {clips.map((clip) => (
            <ReelCard key={clip.id} clip={clip} onMove={(next) => onMove(clip, next)} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ReelCard({ clip, onMove }: { clip: ClipRow; onMove: (next: ClipAudience) => void }) {
  const checks = checksOf(clip);
  const style = styleLabel(checks.stil);
  const reasons = (checks.motive ?? []).slice(0, 2);
  const forFans = clipAudience(clip) === "fan";
  const locked = clip.status === "scheduled" || clip.status === "published";
  const withSong = Boolean(clip.file_song);
  const path = clip.file_song ?? clip.file_nosong;
  const fileName = `${clip.kind ?? "reel"}-${withSong ? "cu-piesa" : "fara-piesa"}.mp4`;

  return (
    <li className="flex flex-col overflow-hidden rounded-[20px] bg-card ring-1 ring-line">
      <div className="relative aspect-[9/16] bg-black">
        <ClipVideo key={path ?? "none"} path={path} loop />
        <div className="pointer-events-none absolute top-2 right-2">
          <ScoreBadge score={clip.potential_score} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-display text-xl leading-none font-normal uppercase">{kindLabel(clip.kind)}</span>
          {style && (
            <Badge variant="secondary" className="text-xs">
              {style}
            </Badge>
          )}
        </div>
        {checks.motiv_public && (
          <p className={cn("text-xs font-medium", forFans ? "text-fan" : "text-brand")}>{checks.motiv_public}</p>
        )}
        {reasons.length > 0 && (
          <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground">
            {reasons.map((reason) => (
              <li key={reason} className="line-clamp-2">
                {reason}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          {path && (
            <Button asChild size="xs" variant="outline">
              <a href={downloadUrl(path, fileName)} download={fileName}>
                <Download data-icon="inline-start" />
                Descarcă
              </a>
            </Button>
          )}
          {forFans ? (
            <Button size="xs" variant="ghost" onClick={() => onMove("artist")}>
              <ArrowLeftRight data-icon="inline-start" />
              Ia-l pe contul tău
            </Button>
          ) : (
            !locked && (
              <Button size="xs" variant="ghost" onClick={() => onMove("fan")}>
                <ArrowLeftRight data-icon="inline-start" />
                Dă-l la fan page-uri
              </Button>
            )
          )}
        </div>
      </div>
    </li>
  );
}
