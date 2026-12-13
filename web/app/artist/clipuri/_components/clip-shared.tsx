"use client";

import { useState } from "react";
import { Film } from "lucide-react";
import { publicUrl } from "@/lib/storage";
import { friendlyError, NOT_CONNECTED, supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import type { Clip, ClipAudience, Scene, Snippet } from "@/lib/types";

// Ce primește lista de clipuri din baza de date (clips + scena și snippetul folosite).
export type ClipRow = Clip & {
  scene: Pick<Scene, "type" | "energy" | "description" | "source_file" | "start_s" | "end_s"> | null;
  snippet: Pick<Snippet, "type" | "start_s" | "end_s"> | null;
};

// clips.checks, scris de worker (worker/pipeline/checks.py). Clipurile din seed pot avea {}.
export type ClipChecks = {
  probleme?: string[];
  sugestii?: string[];
  lista?: { regula: string; ok: boolean; detalii?: string; obligatoriu?: boolean }[];
  lipsync?: number | null;
  loudness_lufs?: number | null;
  audience?: ClipAudience;
  stil?: string;
  efecte?: string[];
  motive?: string[];
  motiv_public?: string;
};

// Stilurile de montaj (checks.stil).
export const STYLE_LABEL: Record<string, string> = {
  curat: "Curat",
  pop: "Versuri pop",
  beat: "Pe beat",
  glitch: "Glitch",
  boom: "Explozii",
  velocity: "Velocity",
  natural: "Natural",
};

export function styleLabel(stil: string | undefined): string | null {
  return stil ? (STYLE_LABEL[stil] ?? stil) : null;
}

/**
 * Mută clipul între contul artistului și fan page-uri. Scrie și în checks.audience;
 * dacă baza nu are încă coloana audience, salvează doar în checks. Întoarce mesajul de eroare sau null.
 */
export async function saveClipAudience(clip: Pick<Clip, "id" | "checks">, audience: ClipAudience): Promise<string | null> {
  if (!supabase) return NOT_CONNECTED;
  const checks = { ...(clip.checks ?? {}), audience };
  const first = await supabase.from("clips").update({ audience, checks }).eq("id", clip.id);
  if (!first.error) return null;
  if (!/audience/i.test(first.error.message)) return friendlyError(first.error.message);
  const retry = await supabase.from("clips").update({ checks }).eq("id", clip.id);
  return retry.error ? friendlyError(retry.error.message) : null;
}

// Tipurile de clip din worker/pipeline/planner.py.
export const KIND_LABEL: Record<string, string> = {
  teaser: "Teaser",
  lipsync: "Lip-sync",
  challenge: "Challenge",
  pov: "POV",
  countdown: "Countdown",
  bts: "Behind the scenes",
  blooper: "Blooper",
};

export const GOOD_SCORE = 70;

export function kindLabel(kind: string | null): string {
  return kind ? (KIND_LABEL[kind] ?? kind) : "Clip";
}

export function checksOf(clip: Pick<Clip, "checks">): ClipChecks {
  return (clip.checks ?? {}) as ClipChecks;
}

export function hasAiLabel(caption: string | null): boolean {
  return (caption ?? "").toLowerCase().includes("editat cu ai");
}

/** Link de descărcare pentru un clip din bucket-ul public `clips`. */
export function downloadUrl(path: string, fileName: string): string {
  if (path.startsWith("/reels/")) return path;
  return `${publicUrl(path)}?download=${encodeURIComponent(fileName)}`;
}

export function ScoreBadge({ score, className }: { score: number | null; className?: string }) {
  if (score === null || score === undefined) return null;
  const tone = score >= GOOD_SCORE ? "bg-brand text-black" : score >= 40 ? "bg-amber-400 text-black" : "bg-destructive text-white";
  return (
    <span
      className={cn("rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums", tone, className)}
      title="Scor orientativ (0–100): cât respectă clipul regulile platformelor (format, hook, durată, zona sigură). Nu e o predicție de vizualizări."
    >
      {score}
    </span>
  );
}

/** Preview 9:16. Dacă fișierul nu e încă în Storage (datele demo), arată un mesaj în locul video-ului. */
export function ClipVideo({ path, className, loop }: { path: string | null; className?: string; loop?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!path || failed) {
    return (
      <div className={cn("flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-xs text-muted-foreground", className)}>
        <Film className="size-6" />
        Previzualizarea apare după montaj
      </div>
    );
  }
  return (
    <video
      src={`${publicUrl(path)}#t=0.1`}
      preload="metadata"
      playsInline
      controls
      loop={loop}
      className={cn("h-full w-full object-cover", className)}
      onError={() => setFailed(true)}
    />
  );
}

export function VariantToggle({ value, onChange }: { value: "song" | "nosong"; onChange: (value: "song" | "nosong") => void }) {
  return (
    <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs" role="group" aria-label="Varianta clipului">
      {(
        [
          ["song", "Cu piesă"],
          ["nosong", "Fără piesă"],
        ] as const
      ).map(([key, label]) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          aria-pressed={value === key}
          className={cn(
            "rounded-md px-2 py-1 transition-colors",
            value === key ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
