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
    <div className="flex flex-col gap-1 rounded-xl border border-line bg-card p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p
        key={value}
        className={`animate-in fade-in zoom-in-95 font-heading font-semibold tabular-nums duration-500 ${
          hero ? "text-6xl" : "text-4xl"
        }`}
      >
        {value}
      </p>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
      {children}
    </div>
  );
}
