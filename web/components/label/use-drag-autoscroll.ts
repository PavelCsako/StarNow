"use client";

import { useEffect } from "react";

// Cât timp tragi un artist, pagina se derulează singură când duci cursorul lângă marginea de sus sau de jos a ecranului
// (browserul face asta prost sau deloc la drag & drop). Așa ajungi și la „Cont de artist”, și la cardurile managerilor.
const EDGE = 110; // px de la margine în care pornește derularea
const MAX_SPEED = 22; // px pe cadru, lipit de margine

export function useDragAutoScroll(active: boolean) {
  useEffect(() => {
    if (!active) return;
    let y: number | null = null;
    let frame = 0;
    const onDragOver = (e: DragEvent) => {
      y = e.clientY;
    };
    const tick = () => {
      if (y !== null) {
        const h = window.innerHeight;
        let speed = 0;
        if (y < EDGE) speed = -MAX_SPEED * ((EDGE - y) / EDGE);
        else if (y > h - EDGE) speed = MAX_SPEED * ((y - (h - EDGE)) / EDGE);
        if (speed) window.scrollBy(0, Math.round(speed));
      }
      frame = requestAnimationFrame(tick);
    };
    window.addEventListener("dragover", onDragOver);
    frame = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      cancelAnimationFrame(frame);
    };
  }, [active]);
}
