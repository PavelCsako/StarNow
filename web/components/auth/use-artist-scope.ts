"use client";

import { useSyncExternalStore } from "react";
import { DEMO_ARTIST_ID } from "@/lib/demo";
import { AUTH_REQUIRED, useAuth } from "./auth-provider";

// Ce artist e „în lucru” pe ecranele din /artist și /manager:
//   - artistul și managerul văd artistul de care e legat contul lor (profiles.artist_id), adică cel din codul de acces;
//   - label-ul (admin) și modul fără conturi văd artistul ales în /label (ținut minte în browser), implicit artista demo.
// Toate hook-urile care citesc date „ale artistului” (campanii, fan page-uri, rezultate) pleacă de aici.

const STORAGE_KEY = "starnow.label.artist";
const EVENT = "starnow:artist-scope";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readChoice(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Label-ul alege artistul pe care îl deschide în /artist și /manager. Se apelează din handlere, nu la randare. */
export function setLabelArtist(artistId: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, artistId);
  } catch {
    // fără localStorage (fereastră privată): alegerea ține până la refresh
  }
  window.dispatchEvent(new Event(EVENT));
}

export type ArtistScope = {
  /** Artistul în lucru. null cât se verifică sesiunea sau dacă un cont de artist/manager nu e legat de niciun artist. */
  artistId: string | null;
  /** false cât se verifică sesiunea. */
  ready: boolean;
  /** Cont de artist sau de manager fără artist (profiles.artist_id gol). */
  unlinked: boolean;
  /** true = label-ul (sau modul fără conturi) privește artistul ales; false = artistul vine din contul conectat. */
  chosenByLabel: boolean;
};

export function useArtistScope(): ArtistScope {
  const { profile, loading } = useAuth();
  const choice = useSyncExternalStore(subscribe, readChoice, () => null);
  if (AUTH_REQUIRED && loading) return { artistId: null, ready: false, unlinked: false, chosenByLabel: false };
  if (AUTH_REQUIRED && (profile?.role === "artist" || profile?.role === "manager")) {
    return { artistId: profile.artist_id, ready: true, unlinked: !profile.artist_id, chosenByLabel: false };
  }
  return { artistId: choice ?? DEMO_ARTIST_ID, ready: true, unlinked: false, chosenByLabel: true };
}
