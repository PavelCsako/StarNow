import { formatCompact } from "@/lib/format";

// Culorile graficelor din zona Label. Valorile stau în globals.css (--viz-*), câte una pentru tema de noapte și una
// pentru tema de zi, iar Recharts le primește ca var(--…) (merg în fill, stroke și style).
// Paleta de noapte e verificată cu validatorul din skill-ul dataviz (scripts/validate_palette.js), pe cardurile închise:
//   - conturi oficiale #38aa6a + fan page-uri #7a5cd6: trec banda de luminozitate, pragul de saturație, separarea
//     pentru daltonism (ΔE 24,8) și pentru vederea normală (ΔE 31), iar contrastul e peste 3:1. Violetul e același
//     ca în dashboard-ul campaniei, ca fan page-urile să aibă aceeași culoare peste tot.
//   - auriul zonei (#e8b04b) colorează graficele cu o singură serie; rampa aurie trece verificările
//     pentru etape ordonate (descoperite → în așteptare → aprobate).
//   - gri: seriile lăsate în fundal, ca să iasă în evidență una singură (ora cea mai bună).
// Pe tema de zi, aceleași roluri au nuanțe mai închise (verde #23854f, violet #6a4cc6, auriu #9a6b00), ca să aibă contrast pe alb.
export const VIZ = {
  surface: "var(--viz-surface)",
  official: "var(--viz-official)",
  fans: "var(--viz-fans)",
  gold: "var(--viz-gold)",
  goldRamp: ["var(--viz-gold-1)", "var(--viz-gold-2)", "var(--viz-gold-3)"] as const,
  muted: "var(--viz-muted)",
  grid: "var(--viz-grid)",
  axis: "var(--viz-axis)",
  ink: "var(--viz-ink)",
  inkMuted: "var(--viz-ink-muted)",
  /** Creștere (delta pozitiv): verdele brandului. Mereu cu săgeată și semn, nu doar culoare. */
  up: "var(--viz-up)",
  hover: "var(--viz-hover)",
} as const;

export const SERIES = {
  official: { label: "Conturi oficiale", color: VIZ.official },
  fans: { label: "Fan page-uri", color: VIZ.fans },
} as const;

/** 4216 → „4.216” */
export function fmtInt(value: number): string {
  return Math.round(value).toLocaleString("ro-RO");
}

/** 0.2695 → „27%”, cu `digits` zecimale: „6,4%”. */
export function fmtPct(share: number, digits = 0): string {
  return `${(share * 100).toLocaleString("ro-RO", { maximumFractionDigits: digits, minimumFractionDigits: 0 })}%`;
}

/** Valorile de pe axe: compacte, fără zecimale inutile („40 mil.”). */
export function fmtAxis(value: number): string {
  return value === 0 ? "0" : formatCompact(value);
}

/** Pluralul în română: 1 campanie, 2 campanii, 20 de campanii, 101 campanii. */
export function plural(count: number, one: string, many: string): string {
  if (count === 1) return `1 ${one}`;
  const rest = count % 100;
  const de = count !== 0 && (rest === 0 || rest >= 20);
  return `${fmtInt(count)} ${de ? "de " : ""}${many}`;
}

/** „dec. 2026” → „dec.” (axele lunare: anul e în tooltip și în tabel). */
export function shortMonth(label: string): string {
  return label.split(" ")[0] ?? label;
}

/** 7 → „07:00” */
export function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}
