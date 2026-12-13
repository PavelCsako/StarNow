"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Download, Loader2, SlidersHorizontal, ThumbsUp } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { DEMO_CAMPAIGN_ID } from "@/lib/demo";
import { formatSeconds } from "@/lib/format";
import { CLIP_PHASES, LABELS, type ClipPhase, type ClipStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCampaign } from "@/components/campaign/campaign-context";
import { ClipDetails } from "./clip-details";
import {
  checksOf,
  ClipVideo,
  downloadUrl,
  GOOD_SCORE,
  hasAiLabel,
  kindLabel,
  ScoreBadge,
  VariantToggle,
  type ClipRow,
} from "./clip-shared";

// Lista clipurilor generate de worker (README → „4. Clipurile”): preview, aprobare, editarea textelor.

type PhaseFilter = "all" | ClipPhase;
type StatusFilter = "all" | ClipStatus;

const SELECT =
  "*, scene:scenes(type, energy, description, source_file, start_s, end_s), snippet:snippets(type, start_s, end_s)";

const DEMO_REEL_FILES: Record<string, string> = {
  "80db5209-baf7-522f-b164-49d0de001010": "/reels/inna-flashbacks-01.mp4",
  "b11e1326-0016-5e55-b75e-249d4c1548f9": "/reels/inna-flashbacks-02.mp4",
  "1dc78c33-1590-5427-93c2-ac7bd10cbf9c": "/reels/inna-flashbacks-03.mp4",
  "d6accd1b-06c7-5843-992a-c2dd3f801b38": "/reels/inna-flashbacks-04.mp4",
};

async function fetchClips(campaignId: string): Promise<ClipRow[] | { error: string }> {
  if (!supabase) return { error: "Lipsesc cheile Supabase" };
  const { data, error } = await supabase
    .from("clips")
    .select(SELECT)
    .eq("campaign_id", campaignId)
    .order("potential_score", { ascending: false, nullsFirst: false })
    .order("created_at");
  if (error) return { error: error.message };
  const rows = (data ?? []) as ClipRow[];
  // The demo campaign keeps its old clip records for historical statistics,
  // while Clipuri shows only the current reels.
  return campaignId === DEMO_CAMPAIGN_ID
    ? rows.filter((clip) => clip.checks?.demo_reel === true).map((clip) => ({
        ...clip,
        file_song: DEMO_REEL_FILES[clip.id] ?? clip.file_song,
      }))
    : rows;
}

export function ClipBoard() {
  const { campaign } = useCampaign();
  const [clips, setClips] = useState<ClipRow[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [phase, setPhase] = useState<PhaseFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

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
    return () => {
      cancelled = true;
    };
  }, [campaign]);

  const patchLocal = useCallback((id: string, patch: Partial<ClipRow>) => {
    setClips((list) => list?.map((c) => (c.id === id ? { ...c, ...patch } : c)) ?? null);
  }, []);

  const reload = useCallback(async () => {
    if (!campaign) return;
    const result = await fetchClips(campaign.id);
    if (!("error" in result)) setClips(result);
  }, [campaign]);

  async function setClipStatus(clip: ClipRow, next: ClipStatus) {
    if (!supabase) return;
    patchLocal(clip.id, { status: next });
    // Schimbăm statusul doar dacă e tot cel pe care îl vedem: altfel clipul s-a schimbat între timp
    // (de exemplu l-a programat calendarul, din alt tab) și nu vrem să-l scoatem din calendar.
    const { data, error } = await supabase
      .from("clips")
      .update({ status: next })
      .eq("id", clip.id)
      .eq("status", clip.status)
      .select("id");
    if (error) {
      patchLocal(clip.id, { status: clip.status });
      toast.error("Nu am putut schimba statusul", { description: error.message });
    } else if (!data?.length) {
      toast.info("Clipul s-a schimbat între timp. Am reîncărcat lista.");
      await reload();
    }
  }

  async function approveGood() {
    if (!supabase || !clips) return;
    const targets = clips.filter((c) => c.status === "draft" && (c.potential_score ?? 0) >= GOOD_SCORE);
    if (targets.length === 0) {
      toast.info(`Niciun clip în ciornă cu scorul de cel puțin ${GOOD_SCORE}`);
      return;
    }
    setBulkBusy(true);
    const { data, error } = await supabase
      .from("clips")
      .update({ status: "approved" })
      .in("id", targets.map((c) => c.id))
      .eq("status", "draft")
      .select("id");
    setBulkBusy(false);
    if (error) {
      toast.error("Nu am putut aproba clipurile", { description: error.message });
      return;
    }
    const ids = (data ?? []).map((row: { id: string }) => row.id);
    setClips((list) => list?.map((c) => (ids.includes(c.id) ? { ...c, status: "approved" } : c)) ?? null);
    toast.success(`${ids.length} ${ids.length === 1 ? "clip aprobat" : "clipuri aprobate"}`);
    if (ids.length < targets.length) await reload();
  }

  const visible = useMemo(
    () => (clips ?? []).filter((c) => (phase === "all" || c.phase === phase) && (status === "all" || c.status === status)),
    [clips, phase, status],
  );
  const openClip = clips?.find((c) => c.id === openId) ?? null;

  if (!campaign) return null;

  const total = clips?.length ?? 0;
  const approved = clips?.filter((c) => c.status === "approved").length ?? 0;
  const scheduled = clips?.filter((c) => c.status === "scheduled" || c.status === "published").length ?? 0;
  const goodDrafts = clips?.filter((c) => c.status === "draft" && (c.potential_score ?? 0) >= GOOD_SCORE).length ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading">Clipurile</h1>
          <p className="text-sm text-muted-foreground">
            {clips === null
              ? "Se încarcă…"
              : `${total} clipuri 9:16 · ${approved} aprobate · ${scheduled} programate sau publicate.${campaign.id === DEMO_CAMPAIGN_ID ? "" : " Varianta fără piesă e pentru sunetul oficial din aplicație."}`}
          </p>
        </div>
        <Button onClick={() => void approveGood()} disabled={bulkBusy || goodDrafts === 0}>
          {bulkBusy ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <ThumbsUp data-icon="inline-start" />}
          Aprobă clipurile cu scor ≥ {GOOD_SCORE}
          {goodDrafts > 0 && ` (${goodDrafts})`}
        </Button>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden />
        <FilterChips
          value={phase}
          onChange={setPhase}
          options={[["all", "Toate fazele"], ...CLIP_PHASES.map((p) => [p, LABELS.phase[p]] as [ClipPhase, string])]}
        />
        <span className="mx-1 hidden h-5 w-px bg-line sm:block" />
        <FilterChips
          value={status}
          onChange={setStatus}
          options={[
            ["all", "Toate"],
            ["draft", LABELS.clipStatus.draft],
            ["approved", LABELS.clipStatus.approved],
            ["scheduled", LABELS.clipStatus.scheduled],
            ["published", LABELS.clipStatus.published],
          ]}
        />
      </div>

      {loadError ? (
        <p className="rounded-xl border border-destructive/50 bg-card p-4 text-sm text-destructive">
          Nu am putut citi clipurile: {loadError}
        </p>
      ) : clips === null ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="aspect-[9/16] animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : total === 0 ? (
        <p className="rounded-[20px] border border-line bg-card p-4 text-sm text-muted-foreground">
          Niciun clip încă. Din pagina campaniei pornești „Generează clipurile”, iar clipurile gata apar aici.
        </p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">Niciun clip pentru filtrele alese.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((clip) => (
            <ClipCard
              key={clip.id}
              clip={clip}
              onOpen={() => setOpenId(clip.id)}
              onStatus={(next) => void setClipStatus(clip, next)}
            />
          ))}
        </ul>
      )}

      {openClip && (
        <ClipDetails
          clip={openClip}
          open
          onOpenChange={(open) => !open && setOpenId(null)}
          onSaved={(patch) => patchLocal(openClip.id, patch)}
          onStatus={(next) => void setClipStatus(openClip, next)}
        />
      )}
    </div>
  );
}

function ClipCard({ clip, onOpen, onStatus }: { clip: ClipRow; onOpen: () => void; onStatus: (next: ClipStatus) => void }) {
  const [variant, setVariant] = useState<"song" | "nosong">("song");
  const songOnly = clip.checks?.demo_reel === true;
  const problems = checksOf(clip).probleme ?? [];
  const locked = clip.status === "scheduled" || clip.status === "published";
  const path = songOnly || variant === "song" ? clip.file_song : clip.file_nosong;

  return (
    <li
      className={cn(
        "flex flex-col overflow-hidden rounded-[20px] bg-card ring-1",
        clip.status === "draft" ? "ring-line" : "ring-brand/60",
      )}
    >
      <div className="relative aspect-[9/16] bg-black">
        <ClipVideo key={path ?? "none"} path={path} />
        <div className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-2">
          <Badge variant="secondary" className="bg-black/70 text-white">
            {kindLabel(clip.kind)}
          </Badge>
          <ScoreBadge score={clip.potential_score} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        {/* Titlul clipului, ca în prototip: tipul, mare, și primul hook scris de AI */}
        <div className="flex flex-col gap-0.5">
          <h3 className="font-display text-2xl leading-none font-normal uppercase">{kindLabel(clip.kind)}</h3>
          {clip.hooks[0] && <p className="line-clamp-2 text-sm font-medium">{clip.hooks[0]}</p>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!songOnly && <VariantToggle value={variant} onChange={setVariant} />}
          <span className="text-xs text-muted-foreground tabular-nums">
            {clip.duration_s !== null ? formatSeconds(Number(clip.duration_s), 0) : "—"}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          {clip.phase ? LABELS.phase[clip.phase] : "Fără fază"} · {LABELS.clipStatus[clip.status]}
        </p>
        {clip.caption && <p className="line-clamp-3 text-sm">{clip.caption}</p>}
        {clip.hashtags.length > 0 && (
          <p className="line-clamp-1 text-xs text-fan">{clip.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ")}</p>
        )}
        {(problems.length > 0 || !hasAiLabel(clip.caption)) && (
          <p className="flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
            <AlertTriangle className="size-3.5 shrink-0" />
            {problems.length > 0
              ? `${problems.length} ${problems.length === 1 ? "problemă" : "probleme"}`
              : "Lipsește eticheta „Editat cu AI”"}
          </p>
        )}
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          {locked ? (
            <Badge className="gap-1">
              <CheckCircle2 className="size-3" /> {LABELS.clipStatus[clip.status]}
            </Badge>
          ) : clip.status === "approved" ? (
            <Button size="xs" variant="outline" onClick={() => onStatus("draft")}>
              Înapoi la ciornă
            </Button>
          ) : (
            <Button size="xs" onClick={() => onStatus("approved")}>
              Aprobă
            </Button>
          )}
          {path && (
            <Button asChild size="xs" variant="outline">
              <a href={downloadUrl(path, `${clip.kind ?? "clip"}-${songOnly || variant === "song" ? "cu-piesa" : "fara-piesa"}.mp4`)} download={path.startsWith("/reels/") ? `${clip.kind ?? "clip"}-cu-piesa.mp4` : undefined}>
                <Download data-icon="inline-start" />
                Descarcă
              </a>
            </Button>
          )}
          <Button size="xs" variant="ghost" onClick={onOpen}>
            Detalii
          </Button>
        </div>
      </div>
    </li>
  );
}

function FilterChips<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: [T, string][];
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map(([key, label]) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          aria-pressed={value === key}
          className={cn(
            "rounded-full border px-3 py-1 text-xs transition-colors",
            value === key ? "border-brand bg-brand/10 text-foreground" : "border-line text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
