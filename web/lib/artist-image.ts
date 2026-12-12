// Pozele artiștilor vin de pe globalrecords.com la rezoluție mare (0,5–0,8 MB fiecare). Pe telefon, zeci de astfel de poze
// (colajul de pe prima pagină, roster-ul) umplu memoria și browserul (mai ales Safari pe iPhone) le aruncă: pozele dispar.
// Le cerem prin optimizarea de imagini Next.js (/_next/image): micșorate la lățimea de care e nevoie, în WebP.
// Doar adresele de pe globalrecords.com/wp-content/uploads (next.config.ts → images.remotePatterns); restul rămân cum sunt.

const GLOBAL_RECORDS_UPLOADS = "https://globalrecords.com/wp-content/uploads/";

/** Lățimile permise (next.config.ts → images.imageSizes și deviceSizes). */
export type ArtistImageWidth = 96 | 256 | 384 | 828;

/** Adresa pozei micșorate la `width` pixeli (cu tot cu ecranele retina: dă lățimea în CSS × 2). */
export function artistImage(url: string, width: ArtistImageWidth): string;
export function artistImage(url: string | null | undefined, width: ArtistImageWidth): string | null;
export function artistImage(url: string | null | undefined, width: ArtistImageWidth): string | null {
  if (!url) return null;
  if (!url.startsWith(GLOBAL_RECORDS_UPLOADS)) return url;
  return `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75`;
}

/**
 * Rezerva pentru <img onError>: dacă poza micșorată nu vine (optimizarea nu merge), încearcă o dată poza originală.
 * Folosire: <img src={artistImage(url, 256)} onError={fallbackToOriginal(url)} />.
 */
export function fallbackToOriginal(url: string | null | undefined, onFail?: () => void) {
  return (event: { currentTarget: HTMLImageElement }) => {
    const img = event.currentTarget;
    if (url && img.dataset.original !== "1" && img.src !== url) {
      img.dataset.original = "1";
      img.src = url;
    } else {
      onFail?.();
    }
  };
}
