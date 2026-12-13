"use client";

import { useEffect, useSyncExternalStore } from "react";
import { DEMO_ARTIST_ID } from "@/lib/demo";
import { supabase } from "@/lib/supabase";
import { AUTH_REQUIRED, useAuth } from "./auth-provider";

// Ce artist e „în lucru” pe ecranele din /artist și /manager:
//   - artistul vede artistul de care e legat contul lui (profiles.artist_id), adică cel din codul de acces;
//   - managerul vede unul dintre artiștii lui (manager_artists): cel ales în antet, implicit primul;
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

/** Alege artistul în lucru (label-ul în /label, managerul în antetul zonei lui). Se apelează din handlere, nu la randare. */
export function setLabelArtist(artistId: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, artistId);
  } catch {
    // fără localStorage (fereastră privată): alegerea ține până la refresh
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Același lucru, cu numele potrivit pentru manager. */
export const setScopeArtist = setLabelArtist;

// ───────────── Artiștii unui manager (manager_artists), ținuți minte pe modul ─────────────

export type ScopeArtist = { id: string; name: string; image_url: string | null };

const managerArtists = new Map<string, string[]>();
const managerArtistRows = new Map<string, ScopeArtist[]>();
const inflight = new Map<string, Promise<void>>();
const MANAGER_EVENT = "starnow:manager-artists";

function subscribeManager(onChange: () => void) {
  window.addEventListener(MANAGER_EVENT, onChange);
  return () => window.removeEventListener(MANAGER_EVENT, onChange);
}

function loadManagerArtists(managerId: string): Promise<void> {
  const running = inflight.get(managerId);
  if (running) return running;
  const db = supabase;
  const task = (async () => {
    const { data, error } = db
      ? await db.from("manager_artists").select("artist_id, artists(name, image_url)").eq("manager_id", managerId)
      : { data: [], error: null };
    inflight.delete(managerId);
    // Ordinea din antet: alfabetic, după numele artistului.
    const rows = error ? [] : ((data ?? []) as unknown as { artist_id: string; artists: { name: string; image_url: string | null } | null }[]);
    const list = rows
      .map((r) => ({ id: r.artist_id, name: r.artists?.name ?? "Artist", image_url: r.artists?.image_url ?? null }))
      .sort((a, b) => a.name.localeCompare(b.name, "ro"));
    managerArtistRows.set(managerId, list);
    managerArtists.set(managerId, list.map((a) => a.id));
    window.dispatchEvent(new Event(MANAGER_EVENT));
  })();
  inflight.set(managerId, task);
  return task;
}

/** Citește din nou artiștii managerului (după ce label-ul i-a schimbat). */
export function refreshManagerArtists(managerId: string) {
  managerArtists.delete(managerId);
  managerArtistRows.delete(managerId);
  void loadManagerArtists(managerId);
}

/**
 * Artiștii managerului dat, în ordine alfabetică. null cât se încarcă (sau fără manager).
 * Hook-ul pornește singur citirea; rezultatul e comun tuturor componentelor.
 */
export function useManagerArtistIds(managerId: string | null): string[] | null {
  const ids = useSyncExternalStore(
    subscribeManager,
    () => (managerId ? (managerArtists.get(managerId) ?? null) : null),
    () => null,
  );
  useEffect(() => {
    if (managerId && !managerArtists.has(managerId)) void loadManagerArtists(managerId);
  }, [managerId]);
  return ids;
}

/** Artiștii managerului cu nume și poză (pentru alegerea din antet). null cât se încarcă. */
export function useManagerArtists(managerId: string | null): ScopeArtist[] | null {
  const rows = useSyncExternalStore(
    subscribeManager,
    () => (managerId ? (managerArtistRows.get(managerId) ?? null) : null),
    () => null,
  );
  useEffect(() => {
    if (managerId && !managerArtistRows.has(managerId)) void loadManagerArtists(managerId);
  }, [managerId]);
  return rows;
}

export type ArtistScope = {
  /** Artistul în lucru. null cât se verifică sesiunea sau dacă un cont de artist/manager nu e legat de niciun artist. */
  artistId: string | null;
  /** false cât se verifică sesiunea (și, pentru manager, cât se citesc artiștii lui). */
  ready: boolean;
  /** Cont de artist fără artist, sau cont de manager fără niciun artist. */
  unlinked: boolean;
  /** true = label-ul (sau modul fără conturi) privește artistul ales; false = artistul vine din contul conectat. */
  chosenByLabel: boolean;
  /** Doar pentru manager: artiștii lui (pentru alegerea din antet). */
  managerArtistIds: string[] | null;
};

export function useArtistScope(): ArtistScope {
  const { profile, loading, demoRole } = useAuth();
  const choice = useSyncExternalStore(subscribe, readChoice, () => null);
  const isManager = AUTH_REQUIRED && profile?.role === "manager";
  const managerIds = useManagerArtistIds(isManager ? (profile?.manager_id ?? null) : null);

  if (AUTH_REQUIRED && loading) return { artistId: null, ready: false, unlinked: false, chosenByLabel: false, managerArtistIds: null };
  if (AUTH_REQUIRED && profile?.role === "artist") {
    return { artistId: profile.artist_id, ready: true, unlinked: !profile.artist_id, chosenByLabel: false, managerArtistIds: null };
  }
  if (isManager && profile) {
    // Conturile de manager făcute înainte de tabela managers erau legate direct de un artist.
    if (!profile.manager_id) {
      const own = profile.artist_id ? [profile.artist_id] : [];
      return { artistId: profile.artist_id, ready: true, unlinked: !profile.artist_id, chosenByLabel: false, managerArtistIds: own };
    }
    if (!managerIds) return { artistId: null, ready: false, unlinked: false, chosenByLabel: false, managerArtistIds: null };
    // Contul demo de manager rămâne mereu pe artista demo, chiar dacă lista artiștilor nu s-a putut citi.
    if (demoRole === "manager" && managerIds.length === 0) {
      return { artistId: DEMO_ARTIST_ID, ready: true, unlinked: false, chosenByLabel: false, managerArtistIds: [DEMO_ARTIST_ID] };
    }
    // Fără o alegere: artista demo, dacă e a lui (are campania demo), altfel primul artist.
    const fallback = managerIds.includes(DEMO_ARTIST_ID) ? DEMO_ARTIST_ID : (managerIds[0] ?? null);
    const artistId = choice && managerIds.includes(choice) ? choice : fallback;
    return { artistId, ready: true, unlinked: managerIds.length === 0, chosenByLabel: false, managerArtistIds: managerIds };
  }
  return { artistId: choice ?? DEMO_ARTIST_ID, ready: true, unlinked: false, chosenByLabel: true, managerArtistIds: null };
}
