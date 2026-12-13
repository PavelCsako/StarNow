"use client";

import { useRef, useState } from "react";
import { Download, Lock, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Countdown } from "./countdown";

// url: undefined = linkul se creează; null = fișierul lipsește din Storage.
type MediaProps = { url: string | null | undefined; disabled: boolean; onDownload: () => void };

// Un clip din kit: previzualizare fără sunet, pornește și se oprește la atingere.
// ready: reel gata editat, de postat așa cum e (altfel o scenă din kit, de montat).
export function KitVideo({
  url,
  disabled,
  onDownload,
  number,
  label,
  ready = false,
}: MediaProps & { number: number; label?: string; ready?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [broken, setBroken] = useState(false);
  const missing = url === null || broken;

  function toggle() {
    const el = video.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => setBroken(true));
    else el.pause();
  }

  return (
    <div className="relative aspect-9/16 overflow-hidden rounded-lg border border-line bg-muted">
      {url && !broken && (
        <>
          <video
            ref={video}
            src={`${url}#t=0.1`} // #t=0.1: iPhone arată primul cadru, nu un dreptunghi negru
            muted
            loop
            playsInline
            preload="metadata"
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onError={() => setBroken(true)}
            className="size-full object-cover"
          />
          {/* Butonul de redare stă jos, ca să nu acopere fețele. */}
          <button
            type="button"
            onClick={toggle}
            aria-label={`${playing ? "Oprește" : "Redă"} clipul ${number}`}
            className="absolute inset-0 flex items-end justify-center pb-3"
          >
            {!playing && (
              <span className="rounded-full bg-background/60 p-2">
                <Play className="size-4 fill-current" />
              </span>
            )}
          </button>
          <Button
            size="icon-lg"
            variant="secondary"
            disabled={disabled}
            onClick={onDownload}
            aria-label={`Descarcă clipul ${number}`}
            className="absolute top-2 right-2"
          >
            <Download />
          </Button>
          {label && (
            <span
              className={cn(
                "pointer-events-none absolute top-2 left-2 max-w-[60%] rounded-md px-1.5 py-0.5 text-[10px] leading-tight font-semibold",
                ready ? "bg-brand text-black" : "bg-background/70 text-foreground",
              )}
            >
              {label}
            </span>
          )}
        </>
      )}
      {(missing || url === undefined) && (
        <p className="flex size-full items-center justify-center p-3 text-center text-xs text-muted-foreground">
          {missing ? "Fișier indisponibil" : disabled ? "Expirat" : "Se pregătește…"}
        </p>
      )}
    </div>
  );
}

// Snippetul piesei: blocat, cu numărătoare inversă, până se deschide fereastra de postare.
export function KitSnippet({
  url,
  disabled,
  onDownload,
  unlocked,
  opensAt,
  opensLabel,
}: MediaProps & { unlocked: boolean; opensAt: number | null; opensLabel: string }) {
  if (!unlocked) {
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-dashed border-brand/60 p-3">
        <p className="flex items-center gap-2 font-medium">
          <Lock className="size-4 text-brand" /> Snippetul piesei e blocat
        </p>
        {opensAt !== null && <Countdown target={opensAt} />}
        <p className="text-xs text-muted-foreground">{opensLabel}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-line p-3">
      <p className="text-sm font-medium">Snippetul piesei</p>
      {url ? (
        <div className="flex items-center gap-2">
          <audio controls preload="metadata" src={url} className="h-10 min-w-0 flex-1" />
          <Button size="icon-lg" variant="secondary" disabled={disabled} onClick={onDownload} aria-label="Descarcă snippetul">
            <Download />
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          {url === null ? "Fișier indisponibil" : disabled ? "Expirat" : "Se pregătește…"}
        </p>
      )}
    </div>
  );
}
