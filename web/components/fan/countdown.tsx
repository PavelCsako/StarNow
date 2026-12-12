"use client";

import { useEffect, useState } from "react";

// Ora curentă, actualizată în fiecare secundă cât timp `target` n-a trecut.
function useNow(target: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      const next = Date.now();
      setNow(next);
      if (next >= target) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [target]);
  return now;
}

// true din clipa în care momentul `target` a trecut; null (necunoscut) rămâne blocat.
export function useReached(target: number | null) {
  const now = useNow(target ?? 0);
  return target !== null && now >= target;
}

// Numărătoare inversă: zile, ore, minute, secunde.
export function Countdown({ target }: { target: number }) {
  const now = useNow(target);
  const left = Math.max(0, Math.floor((target - now) / 1000));
  const parts = [
    { value: Math.floor(left / 86400), label: "zile" },
    { value: Math.floor(left / 3600) % 24, label: "ore" },
    { value: Math.floor(left / 60) % 60, label: "min" },
    { value: left % 60, label: "sec" },
  ];
  return (
    <div role="timer" className="grid grid-cols-4 gap-2 text-center">
      {parts.map((p) => (
        <div key={p.label} className="rounded-lg border border-line bg-background py-2">
          <div className="font-heading text-2xl font-semibold text-brand tabular-nums">
            {String(p.value).padStart(2, "0")}
          </div>
          <div className="text-xs text-muted-foreground">{p.label}</div>
        </div>
      ))}
    </div>
  );
}
