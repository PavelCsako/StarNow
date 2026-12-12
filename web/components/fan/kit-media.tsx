"use client";

import { useRef, useState } from "react";
import { Download, Lock, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Countdown } from "./countdown";

// url: undefined = linkul se creează; null = fișierul lipsește din Storage.
type MediaProps = { url: string | null | undefined; disabled: boolean; onDownload: () => void };

// Un clip din kit: previzualizare fără sunet, pornește și se oprește la atingere.
export function KitVideo({ url, disabled, onDownload, number }: MediaProps & { number: number }) {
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
          <button
            type="button"
            onClick={toggle}
            aria-label={`${playing ? "Oprește" : "Redă"} clipul ${number}`}
            className="absolute inset-0 flex items-center justify-center"
          >
            {!playing && (
              <span className="rounded-full bg-background/60 p-3">
                <Play className="size-6 fill-current" />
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
        </>
      )}
      {(missing || url === undefined) && (
        <p className="flex size-full items-center justify-center p-3 text-center text-xs text-muted-foreground">
          {missing ? "Fișier indisponibil" : disabled ? "Expirat" : "Se pregătește…"}
        </p>
      )}
      <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-brand px-1 py-1.5 text-center text-xs font-medium text-primary-foreground">
        Exclusiv: nepostat nicăieri
      </span>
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
