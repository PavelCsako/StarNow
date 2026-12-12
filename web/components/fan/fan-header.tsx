"use client";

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
    <header className="relative flex aspect-4/3 flex-col justify-end overflow-hidden rounded-xl bg-linear-to-br from-fan/40 to-card ring-1 ring-foreground/10">
      {imageUrl && !broken && (
        // Poza vine de pe site-ul label-ului; <img> simplu, ca să nu cerem configurare în next.config.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={artistName}
          onError={() => setBroken(true)}
          className="absolute inset-0 size-full object-cover object-top"
        />
      )}
      <div aria-hidden className="absolute inset-0 bg-linear-to-t from-background via-background/40 to-transparent" />
      <div className="relative flex flex-col items-start gap-1 p-4">
        <Badge>
          <BadgeCheck data-icon="inline-start" /> Fan page oficial
        </Badge>
        <h2 className="font-heading text-5xl leading-none font-bold">{artistName}</h2>
        <p className="text-sm text-muted-foreground">
          {count === null ? "Fan club oficial" : `${count} ${count === 1 ? "fan page aprobat" : "fan page-uri aprobate"}`}
        </p>
      </div>
    </header>
  );
}
