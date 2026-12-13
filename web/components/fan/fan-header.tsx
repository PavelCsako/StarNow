"use client";

import { artistImage, fallbackToOriginal } from "@/lib/artist-image";
import { useEffect, useState } from "react";
import { BadgeCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { DEMO_ARTIST_ID } from "@/lib/demo";
import { useArtistInfo } from "./use-artist-info";

// Antetul fan club-ului: poza artistului, numele și câte fan page-uri sunt în program.
export function FanHeader() {
  const { artistName, imageUrl } = useArtistInfo();
  const [count, setCount] = useState<number | null>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase
      .from("fan_pages")
      .select("id", { count: "exact", head: true })
      .eq("artist_id", DEMO_ARTIST_ID)
      .eq("status", "approved")
      .then(({ count }) => {
        if (alive) setCount(count);
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <header className="relative isolate flex aspect-square flex-col justify-end overflow-hidden rounded-[24px] bg-black text-white ring-1 ring-line">
      {imageUrl && !broken && (
        // Poza vine de pe site-ul label-ului, micșorată (lib/artist-image.ts); dacă nu merge, se ia originalul.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={artistImage(imageUrl, 828)}
          alt={artistName}
          onError={fallbackToOriginal(imageUrl, () => setBroken(true))}
          className="absolute inset-0 -z-20 size-full object-cover object-top"
        />
      )}
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          background: imageUrl && !broken
            ? "linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(0,0,0,.82) 100%)"
            : "radial-gradient(70% 60% at 20% 15%, rgba(122,92,214,.6), transparent 70%), radial-gradient(70% 60% at 90% 80%, rgba(60,179,113,.45), transparent 70%), #000",
        }}
      />
      <div className="sn-sweep" aria-hidden />
      <div className="relative flex flex-col items-start gap-1 p-4">
        <Badge>
          <BadgeCheck data-icon="inline-start" /> Fan page oficial
        </Badge>
        <h2 className="font-display text-[clamp(3.5rem,18vw,5.5rem)] leading-[0.88] font-normal uppercase [overflow-wrap:anywhere]">
          {artistName}
          <span className="sn-eq" aria-hidden>
            <i />
            <i />
            <i />
            <i />
          </span>
        </h2>
        <p className="text-sm text-white/80">
          {count === null ? "Fan club oficial" : `${count} ${count === 1 ? "fan page aprobat" : "fan page-uri aprobate"}`}
        </p>
      </div>
    </header>
  );
}
