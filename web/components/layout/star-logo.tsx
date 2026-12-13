import { cn } from "@/lib/utils";

/**
 * Logo-ul StarNow, „Constelația”: artistul în centru, legat de cele patru zone, fiecare în culoarea ei
 * (Label, Manager, Artist, Fan page). Liniile și centrul iau culoarea textului, deci merge pe ambele teme.
 * Iconița din tab (app/icon.svg, favicon.ico, apple-icon.png) e același desen, pe fundal negru.
 */
export function StarLogo({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={cn("shrink-0", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path d="M50 50L50 12M50 50L86 38M50 50L72 86M50 50L18 78" stroke="currentColor" strokeOpacity={0.55} strokeWidth={5} />
      <circle cx="50" cy="50" r="12" fill="currentColor" />
      <circle cx="50" cy="12" r="10" className="fill-role-label" />
      <circle cx="86" cy="38" r="10" className="fill-role-manager" />
      <circle cx="72" cy="86" r="10" className="fill-role-artist" />
      <circle cx="18" cy="78" r="10" className="fill-role-fan" />
    </svg>
  );
}
