import type { FanPage } from "@/lib/types";

// Pragul de încredere de la care o pagină e „recomandată” (decizia echipei: artistul sau managerul alege pe baza statisticilor).
export const RECOMMENDED_MIN_SCORE = 60;
// Aplicările din formular n-au scor calculat (trust_score e null): le recomandăm dacă trec de criteriul de urmăritori din README.
export const RECOMMENDED_MIN_FOLLOWERS = 1000;
// Avertismentele care exclud o pagină din recomandări, oricât de bun ar fi scorul.
export const BLOCKING_FLAGS = ["managed_network", "low_engagement"] as const;

// O singură regulă, folosită și de insigna „Recomandată” de pe card, și de butonul „Aprobă recomandate”:
// - fără managed_network sau low_engagement;
// - trust_score ≥ 60, sau (dacă scorul lipsește) cel puțin 1.000 de urmăritori;
// - contul oficial al artistului nu e recomandat niciodată.
export function isRecommended(page: FanPage): boolean {
  if (page.is_official) return false;
  if (BLOCKING_FLAGS.some((f) => page.flags.includes(f))) return false;
  if (page.trust_score === null) return page.followers >= RECOMMENDED_MIN_FOLLOWERS;
  return page.trust_score >= RECOMMENDED_MIN_SCORE;
}
