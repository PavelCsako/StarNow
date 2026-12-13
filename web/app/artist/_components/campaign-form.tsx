"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { CheckCircle2, FileAudio, FileVideo, HardDrive, Loader2, Sparkles, Trash2, Upload, X } from "lucide-react";
import { DEMO_NO_SAVE } from "@/lib/demo-role";
import { friendlyError, inDemo, supabase } from "@/lib/supabase";
import { DEMO_ARTIST_ID } from "@/lib/demo";
import { newId } from "@/lib/id";
import { adminFetch } from "@/lib/accounts";
import { startMontage } from "@/lib/start-montage";
import { fileExtension, listFiles, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB, safeFileName, uploadWithProgress } from "@/lib/storage";
import { formatBytes, formatSeconds } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Campaign } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { useCampaign } from "@/components/campaign/campaign-context";

// Ecranul 1 din README: piesa, versurile, data lansării și filmările.
// Fișierele urcă direct din browser în bucket-ul `raw` (privat):
//   raw/{campaign_id}/piesa.{mp3|wav}      → campaigns.song_path = "piesa.{ext}"
//   raw/{campaign_id}/filmari/{nume}.mp4   → doar fișierele de maximum 50 MB (Supabase Free)
// Filmările mai mari rămân pe laptopul cu worker-ul, în worker/input/{campaign_id}/ (plan/hackathon.md).

type FootageStatus = "pending" | "uploading" | "uploaded" | "local" | "error";

type FootageItem = {
  key: string;
  file: File;
  duration: number | null;
  width: number | null;
  height: number | null;
  status: FootageStatus;
  progress: number;
  error?: string;
};

type Stored = { song: boolean; footage: { name: string; size: number }[] };

const SONG_ACCEPT = "audio/mpeg,audio/wav,audio/x-wav,audio/mp4,.mp3,.wav,.m4a";
const VIDEO_ACCEPT = "video/mp4,video/quicktime,.mp4,.mov,.m4v";

export function CampaignForm({ mode }: { mode: "new" | "edit" }) {
  const { campaign } = useCampaign();
  const editing = mode === "edit" ? campaign : null;
  // key: formularul pornește de la zero când se schimbă campania aleasă sus.
  return <CampaignFormFields key={editing?.id ?? "new"} mode={mode} editing={editing} />;
}

function CampaignFormFields({ mode, editing }: { mode: "new" | "edit"; editing: Campaign | null }) {
  const router = useRouter();
  const { artist, reload, select } = useCampaign();

  const [title, setTitle] = useState(editing?.song_title ?? "");
  const [releaseDate, setReleaseDate] = useState(editing?.release_date ?? "");
  const [lyrics, setLyrics] = useState(editing?.lyrics ?? "");
  const [song, setSong] = useState<File | null>(null);
  const [songProgress, setSongProgress] = useState<number | null>(null);
  const [footage, setFootage] = useState<FootageItem[]>([]);
  const [stored, setStored] = useState<Stored | null>(null);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  // După prima salvare a unei campanii noi, următoarele apăsări doar reîncearcă upload-urile, pe același ID.
  const [createdId, setCreatedId] = useState<string | null>(null);
  // Ce a urcat deja în sesiunea asta (piesa, filmările), ca butonul „Pornește montajul” să apară și la reîncercări.
  const [sessionUploads, setSessionUploads] = useState({ song: false, footage: 0 });
  const counter = useRef(0);

  // În modul „editare” verificăm ce e deja în Storage: piesa și filmările urcate.
  useEffect(() => {
    if (!editing) return;
    let cancelled = false;
    void (async () => {
      const [root, films] = await Promise.all([listFiles("raw", editing.id), listFiles("raw", `${editing.id}/filmari`)]);
      if (cancelled) return;
      setStored({
        song: Boolean(editing.song_path && root.some((f) => f.name === editing.song_path)),
        footage: films,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [editing]);

  async function removeStored(name: string) {
    if (!editing) return;
    try {
      await adminFetch("/api/footage", { method: "DELETE", body: JSON.stringify({ campaignId: editing.id, name }) });
      setStored((s) => (s ? { ...s, footage: s.footage.filter((f) => f.name !== name) } : s));
      toast.success("Filmarea a fost scoasă", { description: "Nu mai intră în montajele următoare." });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Nu am putut scoate filmarea. Încearcă din nou.");
    }
  }

  function updateItem(key: string, patch: Partial<FootageItem>) {
    setFootage((items) => items.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }

  function pickSong(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      toast.error(`Piesa are ${formatBytes(file.size)}`, {
        description: `Maximum ${MAX_UPLOAD_MB} MB pe fișier. Un MP3 la 320 kbps are cam 8 MB.`,
      });
      return;
    }
    setSong(file);
    setSongProgress(null);
  }

  function addFootage(files: FileList | File[]) {
    const videos = Array.from(files).filter(
      (f) => f.type.startsWith("video/") || ["mp4", "mov", "m4v"].includes(fileExtension(f.name)),
    );
    if (videos.length === 0) {
      toast.error("Alege fișiere video (MP4 sau MOV)");
      return;
    }
    const items: FootageItem[] = videos.map((file) => ({
      key: `f${counter.current++}`,
      file,
      duration: null,
      width: null,
      height: null,
      status: file.size > MAX_UPLOAD_BYTES ? "local" : "pending",
      progress: 0,
    }));
    setFootage((current) => [...current, ...items]);
    for (const item of items) {
      void probeVideo(item.file).then((meta) => updateItem(item.key, meta));
    }
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files.length) addFootage(event.dataTransfer.files);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    if (await inDemo()) {
      toast(DEMO_NO_SAVE, { description: "Campaniile noi și filmările se încarcă din contul real al artistului." });
      return;
    }
    if (!title.trim() || !releaseDate) {
      toast.error("Completează titlul piesei și data lansării");
      return;
    }
    if (mode === "new" && !song && !createdId) {
      toast.error("Alege fișierul piesei (MP3 sau WAV)");
      return;
    }

    setSaving(true);
    const existingId = editing?.id ?? createdId;
    const id = existingId ?? newId();
    let failed = 0;
    let uploadedFootage = 0;
    try {
      const fields = { song_title: title.trim(), release_date: releaseDate, lyrics: lyrics.trim() || null };
      const saved = existingId
        ? await supabase.from("campaigns").update(fields).eq("id", id)
        : await supabase.from("campaigns").insert({ id, artist_id: artist?.id ?? DEMO_ARTIST_ID, ...fields });
      if (saved.error) throw new Error(saved.error.message);
      if (!existingId) setCreatedId(id);

      if (song) {
        const name = `piesa.${fileExtension(song.name) || "mp3"}`;
        setSongProgress(0);
        await uploadWithProgress("raw", `${id}/${name}`, song, setSongProgress);
        const linked = await supabase.from("campaigns").update({ song_path: name }).eq("id", id);
        if (linked.error) throw new Error(linked.error.message);
      }

      for (const item of footage) {
        if (item.status !== "pending" && item.status !== "error") continue;
        updateItem(item.key, { status: "uploading", progress: 0, error: undefined });
        try {
          await uploadWithProgress("raw", `${id}/filmari/${safeFileName(item.file.name)}`, item.file, (progress) =>
            updateItem(item.key, { progress }),
          );
          updateItem(item.key, { status: "uploaded", progress: 100 });
          uploadedFootage += 1;
        } catch (error) {
          failed += 1;
          updateItem(item.key, { status: "error", error: errorText(error) });
        }
      }

      const uploads = { song: sessionUploads.song || Boolean(song), footage: sessionUploads.footage + uploadedFootage };
      setSessionUploads(uploads);
      const hasSong = uploads.song || Boolean(stored?.song);
      const hasFootage = uploads.footage > 0 || (stored?.footage.length ?? 0) > 0;

      await reload();
      select(id);
      if (failed > 0) {
        toast.warning(`Campania e salvată, dar ${failed} ${failed === 1 ? "filmare n-a urcat" : "filmări n-au urcat"}`, {
          description: "Apasă din nou pe Salvează ca să reîncerci.",
        });
      } else if (hasSong && hasFootage) {
        // Piesa și filmările sunt urcate: montajul pornește dintr-un singur clic, direct din notificare.
        toast.success(mode === "new" ? "Campania e creată" : "Campania e salvată", {
          description: "Piesa și filmările sunt încărcate. Poți porni montajul reel-urilor.",
          duration: 30_000,
          action: { label: "Pornește montajul", onClick: () => void launchMontage(id) },
        });
      } else {
        toast.success(mode === "new" ? "Campania e creată" : "Campania e salvată");
      }
      if (mode === "new" && failed === 0) {
        router.push("/artist/snippeturi");
      } else {
        setSong(null);
        setSongProgress(null);
        setFootage((items) => items.filter((item) => item.status !== "uploaded"));
      }
    } catch (error) {
      toast.error("Nu am putut salva campania", { description: errorText(error) });
      setSongProgress(null);
    } finally {
      setSaving(false);
    }
  }

  async function launchMontage(campaignId: string) {
    const error = await startMontage(campaignId);
    if (error) {
      toast.error("Nu am putut porni montajul", { description: error });
      return;
    }
    toast.success("Montajul a pornit. Primești o notificare când reel-urile sunt gata.");
    router.push("/artist/noi");
  }

  const lyricsLines = lyrics.split("\n").filter((line) => line.trim()).length;
  const localItems = footage.filter((item) => item.status === "local");

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading">{mode === "new" ? "Campanie nouă" : "Piesa și filmările"}</h1>
        <p className="text-sm text-muted-foreground">
          Încarci o singură dată piesa, versurile și filmările din ziua de filmare. AI-ul face restul.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Piesa</CardTitle>
          <CardDescription>MP3 sau WAV, maximum {MAX_UPLOAD_MB} MB. Din ea se marchează snippeturile, pe forma de undă.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="song-title">Titlul piesei</Label>
            <Input id="song-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Flashbacks" required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="release-date">Data lansării</Label>
            <Input id="release-date" type="date" value={releaseDate} onChange={(e) => setReleaseDate(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="song-file">Fișierul piesei</Label>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild variant="outline" size="sm">
                <label htmlFor="song-file" className="cursor-pointer">
                  <FileAudio data-icon="inline-start" />
                  {song || stored?.song ? "Schimbă piesa" : "Alege piesa"}
                </label>
              </Button>
              <input
                id="song-file"
                type="file"
                accept={SONG_ACCEPT}
                className="sr-only"
                onChange={(e) => {
                  pickSong(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              {song ? (
                <span className="text-sm">
                  {song.name} · {formatBytes(song.size)}
                </span>
              ) : stored?.song && editing?.song_path ? (
                <span className="flex items-center gap-1.5 text-sm text-brand">
                  <CheckCircle2 className="size-4" /> {editing.song_path} e încărcată
                </span>
              ) : (
                <span className="text-sm text-muted-foreground">Nicio piesă încărcată</span>
              )}
            </div>
            {songProgress !== null && <Progress value={songProgress} aria-label="Upload piesă" />}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Versurile</CardTitle>
          <CardDescription>
            Textul oficial, câte un vers pe rând. AI-ul îl sincronizează pe cuvânt cu vocea din piesă, pentru subtitrări.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Textarea
            value={lyrics}
            onChange={(e) => setLyrics(e.target.value)}
            rows={10}
            placeholder={"Strofa 1…\nRefren…"}
            aria-label="Versurile"
          />
          <p className="text-xs text-muted-foreground">{lyricsLines} rânduri</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Filmările</CardTitle>
          <CardDescription>
            MP4 sau MOV, orizontal (ideal 4K), din toată ziua de filmare: duble, behind the scenes, greșeli. Un fișier
            urcă până la {MAX_UPLOAD_MB} MB; filmările mai mari se procesează direct pe calculatorul de montaj.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-8 text-center transition-colors",
              dragging ? "border-brand bg-brand/5" : "border-line hover:border-brand/60",
            )}
          >
            <Upload className="size-6 text-brand" />
            <span className="text-sm font-medium">Trage filmările aici sau alege-le</span>
            <span className="text-xs text-muted-foreground">Poți alege mai multe deodată</span>
            <input
              type="file"
              accept={VIDEO_ACCEPT}
              multiple
              className="sr-only"
              onChange={(e) => {
                if (e.target.files) addFootage(e.target.files);
                e.target.value = "";
              }}
            />
          </label>

          {footage.length > 0 && (
            <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
              {footage.map((item) => (
                <FootageRow
                  key={item.key}
                  item={item}
                  disabled={saving}
                  onRemove={() => setFootage((items) => items.filter((i) => i.key !== item.key))}
                />
              ))}
            </ul>
          )}

          {localItems.length > 0 && (
            <p className="flex gap-2 rounded-xl border border-line bg-muted p-3 text-xs text-muted-foreground">
              <HardDrive className="mt-0.5 size-4 shrink-0" />
              <span>
                {localItems.length === 1 ? "O filmare are" : `${localItems.length} filmări au`} peste {MAX_UPLOAD_MB} MB și{" "}
                se procesează direct pe calculatorul de montaj, fără să urce pe site.
              </span>
            </p>
          )}

          {stored && stored.footage.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <p className="text-xs font-medium text-muted-foreground">Deja încărcate ({stored.footage.length})</p>
              <div className="flex flex-wrap gap-1.5">
                {stored.footage.map((f) => (
                  <Badge key={f.name} variant="secondary" className="gap-1 pr-1">
                    {f.name} · {formatBytes(f.size)}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void removeStored(f.name)}
                      aria-label={`Scoate filmarea ${f.name}`}
                      className="rounded-full p-0.5 hover:bg-foreground/10 disabled:opacity-50"
                    >
                      <X className="size-3" aria-hidden />
                    </button>
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {(footage.length > 0 || (stored?.footage.length ?? 0) > 0) && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Sparkles className="size-4 shrink-0 text-brand" aria-hidden />
              După salvare, apasă „Pornește montajul”.
            </p>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={saving}>
          {saving && <Loader2 data-icon="inline-start" className="animate-spin" />}
          {mode === "new" && !createdId ? "Creează campania" : "Salvează"}
        </Button>
        {saving && <span className="text-sm text-muted-foreground">Se urcă fișierele…</span>}
      </div>
    </form>
  );
}

function FootageRow({ item, disabled, onRemove }: { item: FootageItem; disabled: boolean; onRemove: () => void }) {
  const vertical = item.width !== null && item.height !== null && item.height > item.width;
  const lowRes = item.width !== null && item.height !== null && Math.min(item.width, item.height) < 1080;
  return (
    <li className="flex flex-col gap-2 p-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <FileVideo className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate text-sm">{item.file.name}</span>
        <span className="text-xs text-muted-foreground">
          {formatBytes(item.file.size)}
          {item.duration !== null && ` · ${formatSeconds(item.duration, 0)}`}
          {item.width !== null && item.height !== null && ` · ${item.width}×${item.height}`}
        </span>
        <StatusBadge item={item} />
        <Button type="button" size="icon-xs" variant="ghost" onClick={onRemove} disabled={disabled} aria-label="Scoate filmarea">
          <Trash2 />
        </Button>
      </div>
      {item.status === "uploading" && <Progress value={item.progress} aria-label={`Upload ${item.file.name}`} />}
      {(vertical || lowRes || item.error) && (
        <p className="text-xs text-destructive">
          {item.error ??
            (vertical
              ? "Filmare verticală: crop-ul 9:16 se face din filmări orizontale."
              : "Rezoluție mică: clipurile 1080×1920 vor ieși neclare.")}
        </p>
      )}
    </li>
  );
}

function StatusBadge({ item }: { item: FootageItem }) {
  switch (item.status) {
    case "pending":
      return <Badge variant="outline">De urcat</Badge>;
    case "uploading":
      return <Badge variant="secondary">{item.progress}%</Badge>;
    case "uploaded":
      return <Badge>Încărcat</Badge>;
    case "local":
      return <Badge variant="outline">Pe calculatorul de montaj</Badge>;
    case "error":
      return <Badge variant="destructive">Eroare</Badge>;
  }
}


/** Durata și rezoluția unei filmări, citite din browser. Pot lipsi (de exemplu HEVC pe Windows). */
function probeVideo(file: File): Promise<Pick<FootageItem, "duration" | "width" | "height">> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const src = URL.createObjectURL(file);
    let settled = false;
    const finish = (meta: Pick<FootageItem, "duration" | "width" | "height">) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(src);
      video.removeAttribute("src");
      resolve(meta);
    };
    video.preload = "metadata";
    video.muted = true;
    video.onloadedmetadata = () =>
      finish({
        duration: Number.isFinite(video.duration) ? video.duration : null,
        width: video.videoWidth || null,
        height: video.videoHeight || null,
      });
    video.onerror = () => finish({ duration: null, width: null, height: null });
    window.setTimeout(() => finish({ duration: null, width: null, height: null }), 10_000);
    video.src = src;
  });
}

function errorText(error: unknown): string {
  return friendlyError(error instanceof Error ? error.message : String(error));
}
