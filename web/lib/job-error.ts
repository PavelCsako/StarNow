/** Mesajul de eroare al unui montaj, spus pe înțelesul artistului (niciodată textul tehnic). */
export function friendlyJobError(error: string | null | undefined): string {
  const text = (error ?? "").trim();
  const lower = text.toLowerCase();
  if (lower.startsWith("anulat")) return "Anulat.";
  if (/filmări|filmari|footage/.test(lower)) {
    return "Nu am găsit filmările campaniei. Urcă-le din „Piesa și filmările”.";
  }
  if (/piesă|piesa|song/.test(lower)) return "Lipsește piesa campaniei.";
  return "Montajul nu a mers. Încearcă din nou.";
}
