"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { FAN_ACCENT } from "./fan-theme";

const SHOW_MS = 3000; // cât stă ecranul de sărbătoare
const FADE_MS = 300; // ultima parte din SHOW_MS: se micșorează și dispare

// Explozia: 24 de bucățele care pleacă din centru, pe două cercuri (aproape și departe).
const COLORS = ["bg-brand", "bg-brand/60", "bg-white", "bg-brand"];
const PARTICLES = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * 2 * Math.PI;
  const distance = i % 2 ? 130 : 210; // în pixeli
  return {
    color: COLORS[i % COLORS.length],
    size: i % 3 ? "size-2.5" : "size-4",
    // Variabilele citite de `animate-out` din tw-animate-css: unde ajunge bucățica.
    style: {
      "--tw-exit-translate-x": `${Math.round(Math.cos(angle) * distance)}px`,
      "--tw-exit-translate-y": `${Math.round(Math.sin(angle) * distance)}px`,
    } as CSSProperties,
  };
});

// Ecran întreg, ~3 secunde, când sosește un drop. O atingere îl închide mai devreme.
// Cu „reduce motion” activat rămâne doar ecranul static, fără explozie și fără tranziții.
export function DropCelebration({ artist, title, onDone }: { artist: string; title: string; onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    navigator.vibrate?.([200, 100, 200, 100, 400]); // iOS nu are vibrate: se ignoră
    const fade = setTimeout(() => setLeaving(true), SHOW_MS - FADE_MS);
    const done = setTimeout(onDone, SHOW_MS);
    return () => {
      clearTimeout(fade);
      clearTimeout(done);
    };
  }, [onDone]);

  // Portal în <body>: se vede și când fanul e pe tabul „Încarcă” (tabul „Drop-uri” e atunci ascuns).
  return createPortal(
    <div
      role="alert"
      onClick={onDone}
      className={`${FAN_ACCENT} fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 overflow-hidden bg-background px-6 text-center ${
        leaving
          ? "motion-safe:animate-out motion-safe:fade-out motion-safe:zoom-out-95 motion-safe:duration-300 motion-safe:fill-mode-forwards"
          : "motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
      }`}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 motion-reduce:hidden">
        <span className="absolute top-1/2 left-1/2 -mt-20 -ml-20 size-40 animate-ping rounded-full border-4 border-brand [animation-fill-mode:forwards] [animation-iteration-count:2]" />
        {PARTICLES.map((p, i) => (
          // Două straturi: cel din afară zboară repede (ease-out), cel din interior se stinge abia la final (ease-in).
          <span
            key={i}
            style={p.style}
            className="absolute top-1/2 left-1/2 animate-out duration-1000 ease-out fill-mode-forwards"
          >
            <span
              className={`block rounded-full ${p.color} ${p.size} animate-out fade-out zoom-out-50 duration-1500 ease-in fill-mode-forwards`}
            />
          </span>
        ))}
      </div>
      <p className="relative font-heading text-4xl leading-tight font-bold text-balance text-brand motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-500">
        Ai primit un drop de la {artist}
      </p>
      <p className="relative text-xl wrap-anywhere motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-700">
        {title}
      </p>
    </div>,
    document.body,
  );
}
