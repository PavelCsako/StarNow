"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { artistImage, fallbackToOriginal } from "@/lib/artist-image";

// Colajul de pe prima pagină: pozele artiștilor Global Records pe două benzi care curg continuu de la dreapta
// la stânga (cea de jos puțin mai încet), ca pe globalrecords.com. Ce primește ca `children` (titlul și zonele)
// stă între cele două benzi. Pozele și numele vin din roster-ul sincronizat de pe site-ul label-ului (tabela artists);
// le afișăm, nu le copiem. Înălțimea pozelor ține de înălțimea ecranului, ca pagina să încapă fără scroll.

type Face = { id: string; name: string; image_url: string };

// Proporții diferite, ca banda să arate a colaj, nu a grilă.
const SHAPES = ["aspect-[4/5]", "aspect-[21/20]", "aspect-[9/10]", "aspect-[5/6]"] as const;
const PHONE_FACES = 8;

export function ArtistMarquee({ children }: { children: React.ReactNode }) {
  const [faces, setFaces] = useState<Face[]>([]);
  // Pe telefon fiecare bandă are cel mult PHONE_FACES poze: o bandă cu toți artiștii, de două ori la rând,
  // e un strat animat lat de mii de pixeli, pe care Safari pe iPhone îl aruncă din memorie (pozele dispar).
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(pointer: coarse), (max-width: 640px)");
    const update = () => setPhone(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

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

  const ready = faces.length >= 4;
  // Două benzi: artiștii de pe poziții pare sus, cei de pe poziții impare jos, ca să nu se repete unul sub altul.
  const limit = phone ? PHONE_FACES : Infinity;
  const top = faces.filter((_, i) => i % 2 === 0).slice(0, limit);
  const bottom = faces.filter((_, i) => i % 2 === 1).slice(0, limit);

  return (
    <>
      {ready && <Band faces={top} duration={70} label="Artiștii Global Records" />}
      {children}
      {ready && <Band faces={bottom.length >= 2 ? bottom : top} duration={88} offset />}
    </>
  );
}

function Band({ faces, duration, offset = false, label }: { faces: Face[]; duration: number; offset?: boolean; label?: string }) {
  // Lista apare de două ori la rând: banda se mută cu jumătate din lățimea ei și reîncepe fără să se vadă tăietura.
  // (Spațiul dintre poze e margine pe fiecare poză, nu gap, ca jumătatea benzii să fie exact o listă.)
  const loop = [...faces, ...faces];
  return (
    <div className="sn-fade-edges w-full shrink-0 overflow-hidden" aria-label={label} aria-hidden={label ? undefined : true}>
      <ul className="sn-marquee m-0 flex w-max list-none p-0" style={{ animationDuration: `${duration}s` }}>
        {loop.map((face, i) => (
          <li
            key={`${face.id}-${i}`}
            aria-hidden={i >= faces.length}
            className={cn(
              "relative mr-2.5 h-[clamp(72px,15vh,150px)] shrink-0 overflow-hidden rounded-2xl bg-muted sm:mr-3",
              SHAPES[((i % faces.length) + (offset ? 2 : 0)) % SHAPES.length],
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={artistImage(face.image_url, 384)} onError={fallbackToOriginal(face.image_url)} alt="" decoding="async" draggable={false} className="size-full object-cover object-top" />
            <div
              className="absolute inset-0"
              style={{ background: "linear-gradient(180deg, rgba(0,0,0,0) 45%, rgba(0,0,0,.78) 100%)" }}
              aria-hidden
            />
            <span className="absolute inset-x-2.5 bottom-2 font-display text-[clamp(0.95rem,2.1vh,1.45rem)] leading-none text-white uppercase [overflow-wrap:anywhere]">
              {face.name}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
