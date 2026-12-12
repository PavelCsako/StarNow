import { formatCompact } from "@/lib/format";

// Culorile graficelor din zona Label. Aplicația e doar pe negru, iar graficele stau pe carduri (--card, #0a1111).
// Paleta e verificată cu validatorul din skill-ul dataviz (scripts/validate_palette.js), pe fundalul #0a1111:
//   - conturi oficiale #38aa6a + fan page-uri #7a5cd6: trec banda de luminozitate, pragul de saturație, separarea
//     pentru daltonism (ΔE 24,8) și pentru vederea normală (ΔE 31), iar contrastul e peste 3:1. Verdele brandului
//     (#3cb371) ieșea puțin din bandă (L 0,684, maxim 0,67), așa că aici e cu un pas mai închis. Violetul e același
//     ca în dashboard-ul campaniei, ca fan page-urile să aibă aceeași culoare peste tot.
//   - auriul zonei (#e8b04b) colorează graficele cu o singură serie; rampa aurie de mai jos trece verificările
//     pentru etape ordonate (descoperite → în așteptare → aprobate), cea mai închisă treaptă are 3,1:1 pe card.
//   - gri #5f6b6b (3,45:1): seriile lăsate în fundal, ca să iasă în evidență una singură (ora cea mai bună).
export const VIZ = {
  surface: "#0a1111",
  official: "#38aa6a",
  fans: "#7a5cd6",
  gold: "#e8b04b",
  goldRamp: ["#7d5d22", "#b3863a", "#e8b04b"] as const,
  muted: "#5f6b6b",
  grid: "#1f2f2f",
  axis: "#2f4f4f",
  ink: "#ffffff",
  inkMuted: "rgba(255, 255, 255, 0.7)",
  /** Creștere (delta pozitiv): verdele brandului, 7,1:1 pe card. Mereu cu săgeată și semn, nu doar culoare. */
  up: "#3cb371",
  hover: "rgba(255, 255, 255, 0.05)",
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
