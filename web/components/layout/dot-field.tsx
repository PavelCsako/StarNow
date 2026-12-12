"use client";

import { useEffect, useRef } from "react";

// Fundalul primei pagini: puncte care plutesc încet pe tot ecranul și se leagă cu linii subțiri când se apropie.
// Cursorul (sau degetul) le împinge ușor și se leagă de ele cu linii verzi; un click trimite o undă care le împrăștie.
// Pe tema de zi punctele sunt închise, pe cea de noapte albe; câteva sunt verzi, din paleta StarNow.
// Cu „mai puțină mișcare” cerută din sistem, punctele stau pe loc. Când tabul nu se vede, animația se oprește.

type Dot = { x: number; y: number; vx: number; vy: number; base: number; r: number; green: boolean };

const LINK = 130; // px: de la ce distanță se leagă două puncte
const REACH = 170; // px: raza în care cursorul împinge punctele și se leagă de ele
const PULSE = 240; // px: raza undei de la click
const GREEN = "60,179,113"; // #3cb371

function dotCount(width: number, height: number) {
  return Math.max(24, Math.min(150, Math.round((width * height) / 10500)));
}

function newDot(width: number, height: number): Dot {
  const angle = Math.random() * Math.PI * 2;
  const base = 0.12 + Math.random() * 0.3;
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    vx: Math.cos(angle) * base,
    vy: Math.sin(angle) * base,
    base,
    r: 1 + Math.random() * 1.8,
    green: Math.random() < 0.28,
  };
}

export function DotField() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointer = { x: 0, y: 0, active: false };
    let width = 0;
    let height = 0;
    let dots: Dot[] = [];
    let frame = 0;
    let running = false;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Păstrăm punctele existente (pe telefon, bara browserului schimbă des înălțimea); doar completăm sau tăiem.
      const target = dotCount(width, height);
      while (dots.length < target) dots.push(newDot(width, height));
      if (dots.length > target) dots = dots.slice(0, target);
      for (const d of dots) {
        d.x = Math.min(d.x, width);
        d.y = Math.min(d.y, height);
      }
      if (calm) draw();
    };

    const step = () => {
      for (const d of dots) {
        if (pointer.active) {
          const dx = d.x - pointer.x;
          const dy = d.y - pointer.y;
          const dist2 = dx * dx + dy * dy;
          if (dist2 < REACH * REACH && dist2 > 0.01) {
            const dist = Math.sqrt(dist2);
            const force = (1 - dist / REACH) * 0.05;
            d.vx += (dx / dist) * force;
            d.vy += (dy / dist) * force;
          }
        }
        // După o împingere, fiecare punct revine încet la viteza lui.
        const speed = Math.hypot(d.vx, d.vy);
        if (speed > d.base) {
          const slow = Math.max(d.base / speed, 0.97);
          d.vx *= slow;
          d.vy *= slow;
        }
        d.x += d.vx;
        d.y += d.vy;
        // Ce iese pe o margine intră pe cealaltă.
        if (d.x < -12) d.x = width + 12;
        else if (d.x > width + 12) d.x = -12;
        if (d.y < -12) d.y = height + 12;
        else if (d.y > height + 12) d.y = -12;
      }
    };

    function draw() {
      if (!ctx) return;
      const dark = document.documentElement.classList.contains("dark");
      const ink = dark ? "255,255,255" : "20,40,40";
      const lineStrength = dark ? 0.28 : 0.22;
      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 1;

      for (let i = 0; i < dots.length; i++) {
        const a = dots[i];
        for (let j = i + 1; j < dots.length; j++) {
          const b = dots[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist2 = dx * dx + dy * dy;
          if (dist2 > LINK * LINK) continue;
          const alpha = (1 - Math.sqrt(dist2) / LINK) * lineStrength;
          ctx.strokeStyle = `rgba(${ink},${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        if (pointer.active) {
          const dist = Math.hypot(a.x - pointer.x, a.y - pointer.y);
          if (dist < REACH) {
            ctx.strokeStyle = `rgba(${GREEN},${((1 - dist / REACH) * 0.75).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
      }

      for (const d of dots) {
        ctx.fillStyle = d.green ? `rgba(${GREEN},0.95)` : `rgba(${ink},${dark ? 0.8 : 0.6})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const loop = () => {
      if (!running) return;
      step();
      draw();
      frame = window.requestAnimationFrame(loop);
    };
    const start = () => {
      if (calm || running) return;
      running = true;
      frame = window.requestAnimationFrame(loop);
    };
    const stop = () => {
      running = false;
      window.cancelAnimationFrame(frame);
    };

    const onMove = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
    };
    // Mouse-ul iese din fereastră, sau degetul se ridică de pe ecran: punctele nu mai sunt atrase de nimic.
    const onOut = (event: PointerEvent) => {
      if (!event.relatedTarget) pointer.active = false;
    };
    const onUp = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") pointer.active = false;
    };
    const onBlur = () => {
      pointer.active = false;
    };
    const onDown = (event: PointerEvent) => {
      for (const d of dots) {
        const dx = d.x - event.clientX;
        const dy = d.y - event.clientY;
        const dist = Math.hypot(dx, dy);
        if (dist < PULSE && dist > 0.01) {
          const push = (1 - dist / PULSE) * 2.4;
          d.vx += (dx / dist) * push;
          d.vy += (dy / dist) * push;
        }
      }
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    resize();
    start();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerout", onOut);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerout", onOut);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      style={{ position: "fixed", inset: 0, zIndex: -1, pointerEvents: "none" }}
    />
  );
}
