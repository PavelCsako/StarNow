"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

// Colajul de pe prima pagină: pozele artiștilor Global Records, pe două rânduri care curg continuu de la dreapta
// la stânga (rândul de jos puțin mai încet), ca pe globalrecords.com. Pozele și numele vin din roster-ul sincronizat
// de pe site-ul label-ului (tabela artists); le afișăm, nu le copiem. Pe hover, rândul se oprește.

type Face = { id: string; name: string; image_url: string };

// Lățimi diferite, ca rândul să arate a colaj, nu a grilă.
const WIDTHS = ["w-36 sm:w-44", "w-48 sm:w-60", "w-40 sm:w-48", "w-44 sm:w-52"] as const;

export function ArtistMarquee() {
  const [faces, setFaces] = useState<Face[]>([]);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void supabase
      .from("artists")
      .select("id, name, image_url")
      .not("slug", "is", null)
      .not("image_url", "is", null)
      .order("name")
      .then(({ data }: { data: Face[] | null }) => {
        if (alive && data) setFaces(data.filter((a) => a.image_url));
      });
    return () => {
      alive = false;
    };
  }, []);

  if (faces.length < 4) return null;

  // Două rânduri: unul cu artiștii de pe poziții pare, altul cu cei de pe poziții impare, ca să nu se repete unul sub altul.
  const top = faces.filter((_, i) => i % 2 === 0);
  const bottom = faces.filter((_, i) => i % 2 === 1);

  return (
    <section aria-label="Artiștii Global Records" className="flex flex-col gap-3 sm:gap-4">
      <Row faces={top} duration={70} />
      <Row faces={bottom.length >= 2 ? bottom : top} duration={88} offset />
    </section>
  );
}

function Row({ faces, duration, offset = false }: { faces: Face[]; duration: number; offset?: boolean }) {
  // Lista apare de două ori la rând: banda se mută cu jumătate din lățimea ei și reîncepe fără să se vadă tăietura.
  // (Spațiul dintre poze e margine pe fiecare poză, nu gap, ca jumătatea benzii să fie exact o listă.)
  const loop = [...faces, ...faces];
  return (
    <div className="sn-fade-edges overflow-hidden">
      <ul className="sn-marquee m-0 flex w-max list-none p-0" style={{ animationDuration: `${duration}s` }}>
        {loop.map((face, i) => (
          <li
            key={`${face.id}-${i}`}
            aria-hidden={i >= faces.length}
            className={cn(
              "relative mr-3 h-48 shrink-0 overflow-hidden rounded-2xl bg-muted sm:mr-4 sm:h-60",
              WIDTHS[((i % faces.length) + (offset ? 2 : 0)) % WIDTHS.length],
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={face.image_url} alt="" decoding="async" draggable={false} className="size-full object-cover object-top" />
            <div
              className="absolute inset-0"
              style={{ background: "linear-gradient(180deg, rgba(0,0,0,0) 45%, rgba(0,0,0,.78) 100%)" }}
              aria-hidden
            />
            <span className="absolute inset-x-3 bottom-2.5 font-display text-2xl leading-none text-white uppercase [overflow-wrap:anywhere] sm:text-[1.7rem]">
              {face.name}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
