import { Info, TrendingDown, TrendingUp } from "lucide-react";
import { FICTIONAL_NOTE } from "@/lib/fictional";
import { cn } from "@/lib/utils";
import { VIZ, fmtPct } from "./viz-theme";

// Piesele dashboard-urilor din zona Label care nu sunt grafice recharts: cifre mari, legende, liste cu bare,
// bara împărțită oficial/fani și varianta tabel a graficelor. Cifrele sunt în culoarea textului; culoarea seriei
// stă doar pe semnul de lângă ele (pătrățel, bară, punct).

/** Eticheta obligatorie lângă orice cifră din lib/fictional.ts: nu sunt cifrele reale ale artiștilor. Textul se poate schimba (ex. managerii demo). */
export function FictionalBadge({ className, children }: { className?: string; children?: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full border border-foreground/30 bg-foreground/[0.06] px-3 py-1 text-xs font-medium text-foreground",
        className,
      )}
    >
      <Info className="size-3.5 shrink-0" aria-hidden />
      {children ?? FICTIONAL_NOTE}
    </span>
  );
}

/** Eticheta scurtă de lângă fiecare grup de cifre inventate. */
function FictionalTag() {
  return (
    <span className="w-fit shrink-0 rounded-full border border-foreground/30 px-2 py-0.5 text-[11px] leading-4 font-medium whitespace-nowrap text-foreground">
      Cifre fictive
    </span>
  );
}

/** O cifră mare cu eticheta ei. `hero` = cifra cu care se deschide ecranul (una singură pe ecran). */
export function StatTile({
  label,
  value,
  note,
  hero,
  real,
  className,
  children,
}: {
  label: string;
  value: string;
  note?: React.ReactNode;
  hero?: boolean;
  /** true = cifră reală, fără eticheta „Cifre fictive”. */
  real?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2 rounded-[20px] border border-line bg-card p-4 sm:p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <p className="text-sm text-muted-foreground">{label}</p>
        {!real && <FictionalTag />}
      </div>
      <p
        className={cn(
          "font-display leading-none tabular-nums break-words",
          hero ? "text-6xl sm:text-7xl" : "text-4xl sm:text-5xl",
        )}
      >
        {value}
      </p>
      {children}
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

/** Variația față de o perioadă numită: săgeată + semn + culoare, niciodată doar culoarea. */
export function Delta({ pct, period }: { pct: number; period: string }) {
  const up = pct >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  const value = `${up ? "+" : "−"}${Math.abs(pct).toLocaleString("ro-RO", { maximumFractionDigits: 1 })}%`;
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 text-sm">
      <span className="flex items-center gap-1 font-semibold" style={{ color: up ? VIZ.up : "var(--destructive)" }}>
        <Icon className="size-4" aria-hidden />
        {value}
      </span>
      <span className="text-muted-foreground">{period}</span>
    </p>
  );
}

/** Cardul unui grafic: titlu, subtitlu, legendă și (opțional) tabelul cu aceleași cifre. */
export function ChartCard({
  title,
  subtitle,
  legend,
  table,
  className,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  legend?: React.ReactNode;
  table?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-4 rounded-[20px] border border-line bg-card p-4 sm:p-5", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-heading text-lg leading-tight font-semibold">{title}</h3>
            <FictionalTag />
          </div>
          {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {legend}
      </div>
      {children}
      {table && (
        <details className="group/table text-sm">
          <summary className="w-fit cursor-pointer text-muted-foreground transition-colors hover:text-foreground">
            Vezi cifrele
          </summary>
          <div className="mt-2 overflow-x-auto">{table}</div>
        </details>
      )}
    </section>
  );
}

/** Legenda: pătrățel (bare) sau linie scurtă (linii) în culoarea seriei, textul în culoarea textului. */
export function Legend({
  items,
  className,
}: {
  items: readonly { label: string; color: string; value?: string; line?: boolean }[];
  className?: string;
}) {
  return (
    <ul className={cn("flex flex-wrap gap-x-4 gap-y-1 text-sm", className)}>
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <span
            className={cn("inline-block shrink-0", item.line ? "h-0.5 w-4 rounded-full" : "size-3 rounded-[3px]")}
            style={{ background: item.color }}
            aria-hidden
          />
          <span>{item.label}</span>
          {item.value && <b className="font-semibold tabular-nums">{item.value}</b>}
        </li>
      ))}
    </ul>
  );
}

export type BarListRow = { key: string; label: string; value: number; display: string; color?: string };

/** Bare orizontale cu numele și cifra pe același rând (o singură culoare: lungimea arată mărimea). */
export function BarList({
  rows,
  color = VIZ.gold,
  label,
  labelWidth = "7.5rem",
}: {
  rows: readonly BarListRow[];
  color?: string;
  /** Numele listei, pentru cititoarele de ecran. */
  label: string;
  labelWidth?: string;
}) {
  const max = Math.max(0, ...rows.map((r) => r.value)) || 1;
  return (
    <ul className="flex flex-col gap-3" aria-label={label}>
      {rows.map((row) => (
        <li
          key={row.key}
          className="grid items-center gap-3 text-sm"
          style={{ gridTemplateColumns: `minmax(0, ${labelWidth}) minmax(0, 1fr) auto` }}
        >
          <span className="truncate" title={row.label}>
            {row.label}
          </span>
          <span className="flex h-2.5 items-center" aria-hidden>
            <span
              className="block h-full rounded-r-[4px]"
              style={{ width: `${Math.max(1.5, (row.value / max) * 100)}%`, background: row.color ?? color }}
            />
          </span>
          <span className="text-right font-semibold tabular-nums">{row.display}</span>
        </li>
      ))}
    </ul>
  );
}

/** Bara subțire împărțită (de ex. oficial / fani), fără text: cifrele stau lângă ea. */
export function SplitBar({
  parts,
  className,
}: {
  parts: readonly { label: string; value: number; color: string }[];
  className?: string;
}) {
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  const label = parts.map((p) => `${p.label}: ${fmtPct(total ? p.value / total : 0)}`).join(", ");
  return (
    <div className={cn("flex h-2 w-full gap-0.5", className)} role="img" aria-label={label} title={label}>
      {parts
        .filter((p) => p.value > 0)
        .map((p) => (
          <span key={p.label} className="h-full min-w-1 rounded-full" style={{ flex: `${p.value} 1 0%`, background: p.color }} />
        ))}
    </div>
  );
}

/** Varianta tabel a unui grafic: aceleași cifre, fără să depinzi de culori sau de hover. */
export function DataTable({ head, rows }: { head: readonly string[]; rows: readonly (readonly React.ReactNode[])[] }) {
  return (
    <table className="w-full min-w-max text-left tabular-nums">
      <thead className="text-xs text-muted-foreground">
        <tr>
          {head.map((h, i) => (
            <th key={h} className={cn("py-1.5 pr-4 font-normal", i > 0 && "text-right")}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, r) => (
          <tr key={r} className="border-t border-line">
            {row.map((cell, c) => (
              <td key={c} className={cn("py-1.5 pr-4", c > 0 && "text-right")}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
