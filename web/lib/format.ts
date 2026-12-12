// Formatări comune pentru interfață (română).

/** 75.4 → „1:15,4” */
export function formatSeconds(seconds: number, decimals = 1): string {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe - minutes * 60;
  const [whole, fraction] = rest.toFixed(decimals).split(".");
  const padded = whole.padStart(2, "0");
  return fraction ? `${minutes}:${padded},${fraction}` : `${minutes}:${padded}`;
}

/** 12_345_678 → „11,8 MB” */
export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2).replace(".", ",")} GB`;
}

/** „2026-12-17” → „17 decembrie 2026”. Data rămâne în ziua din calendar, fără fus orar. */
export function formatDate(isoDate: string, withYear = true): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("ro-RO", {
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** „2026-12-17” + 3 → „2026-12-20” */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Ziua unui timestamp în fusul orar al browserului: „18 decembrie”. Pentru date fără oră, folosește formatDate. */
export function formatDay(isoTimestamp: string, withYear = false): string {
  return new Intl.DateTimeFormat("ro-RO", {
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(new Date(isoTimestamp));
}

/** Ora unui timestamp: „14:05”. */
export function formatTime(isoTimestamp: string): string {
  return new Intl.DateTimeFormat("ro-RO", { hour: "2-digit", minute: "2-digit" }).format(new Date(isoTimestamp));
}

/** Câte zile mai sunt până la o dată (negativ dacă a trecut). Se apelează doar în browser, după încărcarea datelor. */
export function daysUntil(isoDate: string, now: Date): number {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  const target = Date.UTC(y, m - 1, d);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86_400_000);
}

/** Numere mari, scurt: 1,3 K · 48,2 mil. */
export function formatCompact(value: number): string {
  return new Intl.NumberFormat("ro-RO", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}
