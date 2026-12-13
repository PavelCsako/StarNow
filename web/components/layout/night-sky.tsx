"use client";

import { useEffect, useRef } from "react";

// Cerul primei pagini: stele care sclipesc, constelații care plutesc și se rotesc încet, din când în când o stea
// căzătoare. Constelația de lângă cursor se aprinde și se leagă de el; un click lansează o stea căzătoare din punctul
// apăsat. Noaptea: stele albe, constelații mentă și lavandă; ziua: stele închise, constelații verde-închis și violet.
// Cu „mai puțină mișcare” cerută din sistem, cerul stă pe loc. Când tabul nu se vede, animația se oprește.

type Star = { x: number; y: number; r: number; phase: number; speed: number };
type Constellation = {
  pts: [number, number][];
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  size: number;
  tint: 0 | 1;
};
type Shot = { x: number; y: number; t: number; vx: number; vy: number };

// Formele constelațiilor (puncte în unități de „mărime”), legate în ordine.
const SHAPES: [number, number][][] = [
  [[0, 0], [1, 0.1], [1.9, 0.05], [2.7, 0.35], [3.1, 1.05], [2.3, 1.25], [2.15, 0.55]],
  [[0, 0.6], [0.6, 0], [1.2, 0.55], [1.85, 0], [2.4, 0.7]],
  [[0, 0], [0.5, 1.4], [1.1, 2.6], [0.45, 2.75], [1.7, 2.1], [1.55, 0.9], [0.95, 1.35]],
  [[0, 0], [0.7, 0.4], [1.3, 0.2], [1.6, 0.9], [0.9, 1.2], [0, 0]],
  [[0, 1], [0.8, 0.5], [1.6, 0.9], [2.4, 0.2], [3.2, 0.6]],
  [[0, 0], [0.9, 0.3], [1.2, 1.1], [0.4, 1.5], [0, 0], [-0.6, 0.7]],
  [[0, 0], [0.6, 0.8], [1.4, 0.9], [2, 0.3], [2.8, 0.5], [3.3, 1.2]],
  [[0, 0.5], [0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5], [-0.8, 0.6]],
  [[0, 0], [0.4, 0.9], [1.2, 1.2], [2, 0.9], [2.4, 0], [1.2, -0.4], [0, 0]],
  [[0, 1.2], [0.7, 0.6], [1.5, 0.8], [2.1, 0], [2.9, 0.3]],
];

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function newStar(): Star {
  return { x: Math.random(), y: Math.random(), r: rnd(0.4, 1.4), phase: rnd(0, Math.PI * 2), speed: rnd(0.6, 1.8) };
}

export function NightSky() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointer = { x: 0, y: 0, active: false };
    const cons: Constellation[] = SHAPES.map((pts, i) => ({
      pts,
      x: rnd(0.05, 0.95),
      y: rnd(0.05, 0.95),
      vx: rnd(-0.012, 0.012),
      vy: rnd(-0.008, 0.008),
      angle: rnd(0, Math.PI * 2),
      spin: rnd(-0.03, 0.03),
      size: rnd(55, 95),
      tint: (i % 2) as 0 | 1,
    }));
    const shots: Shot[] = [];
    let stars: Star[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let running = false;
    let last = performance.now();
    let nextShot = last + 2500;

    function draw(now: number) {
      if (!ctx) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const dark = document.documentElement.classList.contains("dark");
      const ink = dark ? "255,255,255" : "28,48,52";
      const tints = dark ? ["163,228,191", "199,181,255"] : ["35,133,79", "106,76,198"];
      ctx.clearRect(0, 0, width, height);

      const t = now / 1000;
      for (const s of stars) {
        const twinkle = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
        ctx.fillStyle = `rgba(${ink},${((dark ? 0.2 : 0.14) + (dark ? 0.6 : 0.4) * twinkle).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const c of cons) {
        if (!calm) {
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.angle += c.spin * dt;
          if (c.x < -0.25) c.x = 1.2;
          else if (c.x > 1.25) c.x = -0.2;
          if (c.y < -0.25) c.y = 1.2;
          else if (c.y > 1.25) c.y = -0.2;
        }
        const cos = Math.cos(c.angle);
        const sin = Math.sin(c.angle);
        const pts = c.pts.map(([px, py]) => [
          c.x * width + (px * cos - py * sin) * c.size,
          c.y * height + (px * sin + py * cos) * c.size,
        ]);
        const cx = pts.reduce((sum, p) => sum + p[0], 0) / pts.length;
        const cy = pts.reduce((sum, p) => sum + p[1], 0) / pts.length;
        const near = pointer.active && Math.hypot(pointer.x - cx, pointer.y - cy) < 230;
        const rgb = tints[c.tint];

        ctx.lineWidth = near ? 1.4 : 1;
        ctx.strokeStyle = `rgba(${rgb},${near ? 0.75 : 0.34})`;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
        if (near) {
          ctx.lineWidth = 1;
          ctx.strokeStyle = `rgba(${rgb},0.28)`;
          for (const [x, y] of pts) {
            ctx.beginPath();
            ctx.moveTo(pointer.x, pointer.y);
            ctx.lineTo(x, y);
            ctx.stroke();
          }
        }
        pts.forEach(([x, y], i) => {
          ctx.fillStyle = `rgba(${rgb},${(0.6 + 0.4 * Math.sin(t * 1.4 + i)).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(x, y, (i % 3 === 0 ? 2.6 : 1.7) + (near ? 0.8 : 0), 0, Math.PI * 2);
          ctx.fill();
        });
      }

      if (!calm && now > nextShot) {
        shots.push({ x: rnd(0.1, 0.7) * width, y: rnd(0.02, 0.3) * height, t: 0, vx: 640, vy: 250 });
        nextShot = now + rnd(4000, 9000);
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i];
        s.t += dt;
        const x = s.x + s.t * s.vx;
        const y = s.y + s.t * s.vy;
        const tail = 150;
        const len = Math.hypot(s.vx, s.vy);
        const tx = x - (s.vx / len) * tail;
        const ty = y - (s.vy / len) * tail;
        const g = ctx.createLinearGradient(tx, ty, x, y);
        g.addColorStop(0, `rgba(${dark ? "255,255,255" : tints[1]},0)`);
        g.addColorStop(1, `rgba(${dark ? "255,255,255" : tints[1]},0.9)`);
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(x, y);
        ctx.stroke();
        if (s.t > 1.2) shots.splice(i, 1);
      }
    }

    // Pe telefon cerul e mai ușor: rezoluție mai mică și ~30 de cadre pe secundă, ca să rămână memorie
    // și timp pentru pozele artiștilor (altfel Safari pe iPhone nu le mai desenează).
    const phone = window.matchMedia("(pointer: coarse), (max-width: 640px)").matches;
    const resize = () => {
      // Pe telefon bara de adresă schimbă înălțimea la derulare: nu refacem canvasul pentru câțiva pixeli.
      if (phone && width === window.innerWidth && Math.abs(height - window.innerHeight) < 120 && stars.length) return;
      const dpr = Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.max(80, Math.min(260, Math.round((width * height) / 7000)));
      while (stars.length < target) stars.push(newStar());
      if (stars.length > target) stars = stars.slice(0, target);
      if (calm) draw(performance.now());
    };

    let lastDraw = 0;
    const loop = (now: number) => {
      if (!running) return;
      if (!phone || now - lastDraw >= 32) {
        lastDraw = now;
        draw(now);
      }
      frame = window.requestAnimationFrame(loop);
    };
    const start = () => {
      if (calm || running) return;
      running = true;
      last = performance.now();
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
    const onOut = (event: PointerEvent) => {
      if (!event.relatedTarget) pointer.active = false;
    };
    const onUp = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") pointer.active = false;
    };
    const onDown = (event: PointerEvent) => {
      if (calm) return;
      shots.push({ x: event.clientX, y: event.clientY, t: 0, vx: rnd(-1, 1) > 0 ? 560 : -560, vy: 220 });
    };
    const onBlur = () => {
      pointer.active = false;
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

  return <canvas ref={canvasRef} aria-hidden style={{ position: "fixed", inset: 0, zIndex: -1, pointerEvents: "none" }} />;
}
