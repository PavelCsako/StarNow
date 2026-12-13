"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FileAudio, Loader2, Pause, Play, Plus, Trash2, ZoomIn } from "lucide-react";
import type WaveSurfer from "wavesurfer.js";
import type RegionsPlugin from "wavesurfer.js/dist/plugins/regions.esm.js";
import type { Region, RegionParams } from "wavesurfer.js/dist/plugins/regions.esm.js";
import { friendlyError, supabase } from "@/lib/supabase";
import { newId } from "@/lib/id";
import { fileExtension, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB, signedUrl, uploadWithProgress } from "@/lib/storage";
import { addDays, formatDate, formatSeconds } from "@/lib/format";
import { LABELS, PLATFORMS, SNIPPET_TYPES, type Platform, type Snippet, type SnippetType } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCampaign } from "@/components/campaign/campaign-context";

// Ecranul 2 din README: marcarea bucăților din piesă pe forma de undă (wavesurfer.js + Regions),
// perioada campaniei și platformele. Snippeturile se salvează în tabela `snippets`.

type RegionsApi = ReturnType<(typeof RegionsPlugin)["create"]>;
type Draft = Pick<Snippet, "id" | "type" | "label"> & { start_s: number; end_s: number };
type SongState = "loading" | "missing" | "ready" | "error";

const COLORS: Record<SnippetType, { fill: string; solid: string }> = {
  chorus: { fill: "rgba(60, 179, 113, 0.30)", solid: "#3cb371" },
  hook: { fill: "rgba(245, 197, 66, 0.26)", solid: "#f5c542" },
  verse: { fill: "rgba(96, 165, 250, 0.26)", solid: "#60a5fa" },
  drop: { fill: "rgba(244, 114, 182, 0.26)", solid: "#f472b6" },
};

// Lungimea implicită la adăugare și intervalul recomandat (plan/algoritmi.md: teaser 7–15 s, lip-sync 15–30 s).
const DEFAULT_LENGTH: Record<SnippetType, number> = { chorus: 20, hook: 8, verse: 15, drop: 8 };
const RANGE: Record<SnippetType, [number, number]> = { chorus: [15, 30], hook: [5, 15], verse: [10, 30], drop: [5, 15] };
const HINT: Record<SnippetType, string> = {
  chorus: "Refrenul intră și în kitul fanilor: 15–30 s",
  hook: "Hook-ul, pentru teasere: 5–15 s",
  verse: "Strofa lentă, pentru lip-sync și POV: 10–30 s",
  drop: "Momentul cu energie: 5–15 s",
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const byStart = (a: Draft, b: Draft) => a.start_s - b.start_s;

function toDraft(s: Snippet): Draft {
  return { id: s.id, type: s.type, label: s.label, start_s: Number(s.start_s), end_s: Number(s.end_s) };
}

function regionLabel(type: SnippetType): HTMLElement {
  const el = document.createElement("span");
  el.textContent = LABELS.snippet[type];
  el.style.cssText = `display:inline-block;margin:4px;padding:1px 6px;border-radius:6px;font-size:11px;font-weight:600;color:#000;background:${COLORS[type].solid}`;
  return el;
}

function regionParams(s: Draft): RegionParams {
  return {
    id: s.id,
    start: s.start_s,
    end: s.end_s,
    color: COLORS[s.type].fill,
    content: regionLabel(s.type),
    drag: true,
    resize: true,
    minLength: 1,
  };
}

export function SnippetEditor() {
  const { campaign, reload } = useCampaign();
  const campaignId = campaign?.id;
  const songPath = campaign?.song_path ?? null;
  const campaignRef = useRef(campaign);

  const [snippets, setSnippets] = useState<Draft[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [songUrl, setSongUrl] = useState<string | null>(null);
  const [songState, setSongState] = useState<SongState>("loading");
  const [songUpload, setSongUpload] = useState<number | null>(null);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [daysBefore, setDaysBefore] = useState(10);
  const [daysAfter, setDaysAfter] = useState(10);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const regionsRef = useRef<RegionsApi | null>(null);
  const snippetsRef = useRef<Draft[]>([]);

  useEffect(() => {
    campaignRef.current = campaign;
  }, [campaign]);

  useEffect(() => {
    snippetsRef.current = snippets;
  }, [snippets]);

  // Snippeturile salvate și link-ul semnat al piesei, la fiecare schimbare de campanie.
  useEffect(() => {
    if (!supabase || !campaignId) return;
    const db = supabase;
    let cancelled = false;
    void (async () => {
      const [{ data }, url] = await Promise.all([
        db.from("snippets").select("*").eq("campaign_id", campaignId).order("start_s"),
        songPath ? signedUrl("raw", `${campaignId}/${songPath}`) : Promise.resolve(null),
      ]);
      if (cancelled) return;
      const rows = ((data ?? []) as Snippet[]).map(toDraft);
      const current = campaignRef.current;
      setSnippets(rows);
      setSavedIds(rows.map((r) => r.id));
      setDaysBefore(current?.days_before ?? 10);
      setDaysAfter(current?.days_after ?? 10);
      setPlatforms(current?.platforms ?? []);
      setSongUrl(url);
      setSongState(url ? "loading" : "missing");
      setDirty(false);
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [campaignId, songPath]);

  const updateFromRegion = useCallback((region: Region) => {
    setSnippets((items) =>
      items
        .map((s) => (s.id === region.id ? { ...s, start_s: round2(region.start), end_s: round2(region.end) } : s))
        .sort(byStart),
    );
    setDirty(true);
  }, []);

  // Forma de undă. wavesurfer.js se încarcă doar în browser.
  useEffect(() => {
    if (!songUrl || !containerRef.current) return;
    let destroyed = false;
    let ws: WaveSurfer | null = null;
    void (async () => {
      const [{ default: WaveSurferLib }, { default: Regions }] = await Promise.all([
        import("wavesurfer.js"),
        import("wavesurfer.js/dist/plugins/regions.esm.js"),
      ]);
      if (destroyed || !containerRef.current) return;
      const regions = Regions.create();
      ws = WaveSurferLib.create({
        container: containerRef.current,
        url: songUrl,
        height: 128,
        waveColor: "#5f7f7f", // se vede și pe tema de zi, și pe cea de noapte
        progressColor: "#3cb371",
        cursorColor: "#3cb371",
        cursorWidth: 2,
        barWidth: 2,
        barGap: 1,
        barRadius: 2,
        normalize: true,
        dragToSeek: true,
        plugins: [regions],
      });
      wsRef.current = ws;
      regionsRef.current = regions;

      ws.on("ready", (total) => {
        setDuration(total);
        setSongState("ready");
        regions.clearRegions();
        for (const s of snippetsRef.current) regions.addRegion(regionParams(s));
      });
      ws.on("error", () => setSongState("error"));
      ws.on("timeupdate", (t) => setTime(Math.round(t * 10) / 10));
      ws.on("play", () => setPlaying(true));
      ws.on("pause", () => setPlaying(false));
      ws.on("finish", () => setPlaying(false));
      regions.on("region-updated", (region) => updateFromRegion(region));
      regions.on("region-clicked", (region, event) => {
        event.stopPropagation();
        setActiveId(region.id);
        region.play(true);
      });
    })();
    return () => {
      destroyed = true;
      ws?.destroy();
      wsRef.current = null;
      regionsRef.current = null;
    };
  }, [songUrl, updateFromRegion]);

  function findRegion(id: string): Region | undefined {
    return regionsRef.current?.getRegions().find((r) => r.id === id);
  }

  function addSnippet(type: SnippetType) {
    const ws = wsRef.current;
    const total = ws?.getDuration() || duration;
    if (!ws || !total) return;
    const length = Math.min(DEFAULT_LENGTH[type], total);
    const start = Math.max(0, Math.min(ws.getCurrentTime(), total - length));
    const draft: Draft = { id: newId(), type, label: null, start_s: round2(start), end_s: round2(start + length) };
    regionsRef.current?.addRegion(regionParams(draft));
    setSnippets((items) => [...items, draft].sort(byStart));
    setActiveId(draft.id);
    setDirty(true);
  }

  function removeSnippet(id: string) {
    findRegion(id)?.remove();
    setSnippets((items) => items.filter((s) => s.id !== id));
    setDirty(true);
  }

  function changeType(id: string, type: SnippetType) {
    findRegion(id)?.setOptions({ color: COLORS[type].fill, content: regionLabel(type) });
    setSnippets((items) => items.map((s) => (s.id === id ? { ...s, type } : s)));
    setDirty(true);
  }

  function changeTime(id: string, side: "start_s" | "end_s", value: number) {
    if (!Number.isFinite(value)) return;
    const clamped = round2(Math.max(0, duration ? Math.min(value, duration) : value));
    setSnippets((items) => items.map((s) => (s.id === id ? { ...s, [side]: clamped } : s)).sort(byStart));
    findRegion(id)?.setOptions(side === "start_s" ? { start: clamped } : { end: clamped });
    setDirty(true);
  }

  function playSnippet(id: string) {
    setActiveId(id);
    findRegion(id)?.play(true);
  }

  function togglePlatform(platform: Platform, on: boolean) {
    setPlatforms((list) => (on ? [...new Set([...list, platform])] : list.filter((p) => p !== platform)));
    setDirty(true);
  }

  async function uploadSong(file: File | undefined) {
    if (!file || !supabase || !campaignId) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      toast.error(`Piesa are peste ${MAX_UPLOAD_MB} MB`, { description: "Folosește un MP3 (320 kbps are cam 8 MB)." });
      return;
    }
    const name = `piesa.${fileExtension(file.name) || "mp3"}`;
    try {
      setSongUpload(0);
      await uploadWithProgress("raw", `${campaignId}/${name}`, file, setSongUpload);
      const { error } = await supabase.from("campaigns").update({ song_path: name }).eq("id", campaignId);
      if (error) throw new Error(error.message);
      // Dacă numele rămâne același (piesa.mp3), efectul de încărcare nu rulează din nou: luăm link-ul aici.
      const url = await signedUrl("raw", `${campaignId}/${name}`);
      setSongUrl(url);
      setSongState(url ? "loading" : "error");
      toast.success("Piesa e încărcată");
      await reload();
    } catch (error) {
      toast.error("Nu am putut urca piesa", { description: friendlyError(error instanceof Error ? error.message : String(error)) });
    } finally {
      setSongUpload(null);
    }
  }

  async function save() {
    if (!supabase || !campaignId) return;
    const invalid = snippets.find((s) => s.end_s <= s.start_s);
    if (invalid) {
      toast.error(`${LABELS.snippet[invalid.type]}: finalul trebuie să fie după start`);
      return;
    }
    setSaving(true);
    try {
      const removed = savedIds.filter((id) => !snippets.some((s) => s.id === id));
      if (removed.length) {
        const { error } = await supabase.from("snippets").delete().in("id", removed);
        if (error) throw new Error(error.message);
      }
      if (snippets.length) {
        const { error } = await supabase.from("snippets").upsert(
          snippets.map((s) => ({
            id: s.id,
            campaign_id: campaignId,
            type: s.type,
            start_s: s.start_s,
            end_s: s.end_s,
            label: s.label,
          })),
        );
        if (error) throw new Error(error.message);
      }
      const { error } = await supabase
        .from("campaigns")
        .update({ days_before: daysBefore, days_after: daysAfter, platforms })
        .eq("id", campaignId);
      if (error) throw new Error(error.message);
      setSavedIds(snippets.map((s) => s.id));
      setDirty(false);
      toast.success("Snippeturile sunt salvate");
      await reload();
    } catch (error) {
      toast.error("Nu am putut salva", { description: friendlyError(error instanceof Error ? error.message : String(error)) });
    } finally {
      setSaving(false);
    }
  }

  if (!campaign) return null;

  const hasChorus = snippets.some((s) => s.type === "chorus");
  const firstDay = addDays(campaign.release_date, -daysBefore);
  const lastDay = addDays(campaign.release_date, daysAfter);
  const waveReady = songState === "ready";

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading">Snippeturi</h1>
        <p className="text-sm text-muted-foreground">
          Marchezi 3–4 bucăți din „{campaign.song_title}”: refrenul, hook-ul, un vers și drop-ul. AI-ul pune scenele cu
          energie pe refren și drop, iar close-up-urile pe versul lent.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Forma de undă</CardTitle>
          <CardDescription>
            Adaugă o bucată de la poziția curentă, apoi trage de ea sau de margini. Click pe o bucată o redă.
          </CardDescription>
          {waveReady && (
            <CardAction className="flex items-center gap-2 text-xs text-muted-foreground">
              <ZoomIn className="size-4" />
              <input
                type="range"
                min={0}
                max={200}
                step={10}
                value={zoom}
                onChange={(e) => {
                  const value = Number(e.target.value);
                  setZoom(value);
                  wsRef.current?.zoom(value);
                }}
                aria-label="Zoom"
                className="w-24 accent-brand"
              />
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {songState === "missing" ? (
            <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-line p-6">
              <p className="text-sm text-muted-foreground">
                Piesa nu e încă încărcată. Urc-o aici sau din{" "}
                <Link href="/artist/campanie" className="text-brand underline-offset-4 hover:underline">
                  Piesa și filmările
                </Link>
                .
              </p>
              <Button asChild size="sm" variant="outline" disabled={songUpload !== null}>
                <label className="cursor-pointer">
                  <FileAudio data-icon="inline-start" />
                  Încarcă piesa (MP3 sau WAV)
                  <input
                    type="file"
                    accept="audio/mpeg,audio/wav,audio/x-wav,audio/mp4,.mp3,.wav,.m4a"
                    className="sr-only"
                    onChange={(e) => {
                      void uploadSong(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
              </Button>
              {songUpload !== null && <Progress value={songUpload} className="w-64" aria-label="Upload piesă" />}
            </div>
          ) : (
            <>
              <div className="relative min-h-32 rounded-xl border border-line bg-black px-2 py-3">
                <div ref={containerRef} />
                {songState === "loading" && (
                  <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" /> Se încarcă piesa…
                  </p>
                )}
                {songState === "error" && (
                  <p className="absolute inset-0 flex items-center justify-center text-sm text-destructive">
                    Nu am putut citi piesa. Încearcă din nou fișierul din „Piesa și filmările”.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={!waveReady}
                  onClick={() => void wsRef.current?.playPause()}
                  aria-label={playing ? "Pauză" : "Redă"}
                >
                  {playing ? <Pause data-icon="inline-start" /> : <Play data-icon="inline-start" />}
                  {playing ? "Pauză" : "Redă"}
                </Button>
                <span className="w-28 font-mono text-xs text-muted-foreground tabular-nums">
                  {formatSeconds(time)} / {formatSeconds(duration)}
                </span>
                <span className="mx-1 hidden h-5 w-px bg-line sm:block" />
                {SNIPPET_TYPES.map((type) => (
                  <Button key={type} type="button" size="sm" variant="outline" disabled={!waveReady} onClick={() => addSnippet(type)}>
                    <Plus data-icon="inline-start" style={{ color: COLORS[type].solid }} />
                    {LABELS.snippet[type]}
                  </Button>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Bucățile marcate</CardTitle>
          <CardDescription>
            {snippets.length === 0
              ? "Nicio bucată încă."
              : `${snippets.length} ${snippets.length === 1 ? "bucată" : "bucăți"}${snippets.length < 3 ? " · recomandat: 3–4" : ""}`}
            {snippets.length > 0 && !hasChorus && " · lipsește refrenul, din care se face snippetul din kit"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!loaded ? (
            <p className="text-sm text-muted-foreground">Se încarcă…</p>
          ) : snippets.length === 0 ? (
            <p className="text-sm text-muted-foreground">Apasă pe + Refren, + Hook, + Vers sau + Drop de sub forma de undă.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {snippets.map((s) => (
                <SnippetRow
                  key={s.id}
                  snippet={s}
                  active={s.id === activeId}
                  canPlay={waveReady}
                  onPlay={() => playSnippet(s.id)}
                  onType={(type) => changeType(s.id, type)}
                  onTime={(side, value) => changeTime(s.id, side, value)}
                  onRemove={() => removeSnippet(s.id)}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Perioada și platformele</CardTitle>
          <CardDescription>
            Campania: {formatDate(firstDay, false)} – {formatDate(lastDay)}, cu lansarea pe {formatDate(campaign.release_date, false)}.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="days-before">Zile înainte de lansare</Label>
              <Input
                id="days-before"
                type="number"
                min={0}
                max={30}
                value={daysBefore}
                onChange={(e) => {
                  setDaysBefore(Math.max(0, Math.min(30, Number(e.target.value) || 0)));
                  setDirty(true);
                }}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="days-after">Zile după lansare</Label>
              <Input
                id="days-after"
                type="number"
                min={0}
                max={30}
                value={daysAfter}
                onChange={(e) => {
                  setDaysAfter(Math.max(0, Math.min(30, Number(e.target.value) || 0)));
                  setDirty(true);
                }}
              />
            </div>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Platformele</legend>
            <div className="flex flex-wrap gap-4">
              {PLATFORMS.map((platform) => (
                <label key={platform} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={platforms.includes(platform)}
                    onCheckedChange={(value) => togglePlatform(platform, value === true)}
                  />
                  {LABELS.platform[platform]}
                </label>
              ))}
            </div>
          </fieldset>
        </CardContent>
      </Card>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-background/90 px-4 py-3 backdrop-blur">
        <Button type="button" size="lg" onClick={() => void save()} disabled={saving || !dirty}>
          {saving && <Loader2 data-icon="inline-start" className="animate-spin" />}
          Salvează
        </Button>
        {dirty ? (
          <Badge variant="outline">Modificări nesalvate</Badge>
        ) : (
          <Button asChild variant="ghost" size="lg">
            <Link href="/artist">Mai departe: analiza AI →</Link>
          </Button>
        )}
      </div>
    </div>
  );
}

function SnippetRow({
  snippet,
  active,
  canPlay,
  onPlay,
  onType,
  onTime,
  onRemove,
}: {
  snippet: Draft;
  active: boolean;
  canPlay: boolean;
  onPlay: () => void;
  onType: (type: SnippetType) => void;
  onTime: (side: "start_s" | "end_s", value: number) => void;
  onRemove: () => void;
}) {
  const length = snippet.end_s - snippet.start_s;
  const [min, max] = RANGE[snippet.type];
  const outOfRange = length < min || length > max;
  return (
    <li className={`flex flex-wrap items-center gap-3 py-3 ${active ? "bg-muted/40" : ""}`}>
      <span className="size-3 shrink-0 rounded-full" style={{ background: COLORS[snippet.type].solid }} aria-hidden />
      <Select value={snippet.type} onValueChange={(value) => onType(value as SnippetType)}>
        <SelectTrigger size="sm" className="w-28" aria-label="Tipul bucății">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          {SNIPPET_TYPES.map((type) => (
            <SelectItem key={type} value={type}>
              {LABELS.snippet[type]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <TimeInput label="Start" value={snippet.start_s} onChange={(v) => onTime("start_s", v)} />
      <TimeInput label="Final" value={snippet.end_s} onChange={(v) => onTime("end_s", v)} />
      <span className={`text-sm tabular-nums ${outOfRange ? "text-destructive" : "text-muted-foreground"}`} title={HINT[snippet.type]}>
        {length.toFixed(1).replace(".", ",")} s
      </span>
      {outOfRange && <span className="text-xs text-destructive">{HINT[snippet.type]}</span>}
      <div className="ml-auto flex items-center gap-1">
        <Button type="button" size="icon-sm" variant="ghost" onClick={onPlay} disabled={!canPlay} aria-label="Redă bucata">
          <Play />
        </Button>
        <Button type="button" size="icon-sm" variant="ghost" onClick={onRemove} aria-label="Șterge bucata">
          <Trash2 />
        </Button>
      </div>
    </li>
  );
}

function TimeInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
      {label}
      <Input
        type="number"
        step={0.1}
        min={0}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-7 w-20 text-sm tabular-nums"
        title={formatSeconds(value)}
      />
    </label>
  );
}
