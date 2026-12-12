import type { ReactNode } from "react";

// Un număr mare cu eticheta și nota lui. `hero` = cifra cu care se deschide dashboard-ul (mai mare).
// Cheia (key) = valoarea: când numărul se schimbă, elementul se reface și animația rulează, deci cifrele „pocnesc” live.
export function KpiTile({
  label,
  value,
  note,
  hero,
  children,
}: {
  label: string;
  value: string;
  note?: string;
  hero?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 rounded-[20px] border border-line bg-card p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p
        key={value}
        className={`animate-in fade-in zoom-in-95 font-display leading-none tabular-nums duration-500 ${
          hero ? "text-7xl" : "text-5xl"
        }`}
      >
        {value}
      </p>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
      {children}
    </div>
  );
}
