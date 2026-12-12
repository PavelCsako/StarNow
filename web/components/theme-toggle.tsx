"use client";

import { useSyncExternalStore, type MouseEvent } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";

const noop = () => () => {};

type StartViewTransition = (update: () => void) => { ready: Promise<void> };

// Butonul de temă din antet: noapte ↔ zi. Noua temă se deschide în cerc din buton (View Transitions),
// iar unde browserul nu știe asta sau cineva a cerut mai puțină mișcare, se schimbă direct.
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  // Pe server nu știm tema aleasă; până la montare arătăm iconița de noapte (tema implicită).
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const dark = !mounted || resolvedTheme !== "light";

  function toggle(event: MouseEvent<HTMLButtonElement>) {
    const next = dark ? "light" : "dark";
    const root = document.documentElement;
    const apply = () => {
      root.classList.toggle("dark", next === "dark");
      setTheme(next);
    };
    const start = (document as unknown as { startViewTransition?: StartViewTransition }).startViewTransition;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!start || calm) {
      apply();
      return;
    }
    const x = event.clientX || window.innerWidth - 40;
    const y = event.clientY || 32;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const transition = start.call(document, apply);
    void transition.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 520, easing: "cubic-bezier(.2,.8,.2,1)", pseudoElement: "::view-transition-new(root)" } as KeyframeAnimationOptions,
      );
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Treci pe tema de zi" : "Treci pe tema de noapte"}
      title={dark ? "Tema de zi" : "Tema de noapte"}
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full border border-line text-foreground transition-colors hover:border-brand",
        className,
      )}
    >
      {dark ? <Sun className="size-[18px]" aria-hidden /> : <Moon className="size-[18px]" aria-hidden />}
    </button>
  );
}
