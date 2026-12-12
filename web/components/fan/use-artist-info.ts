"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { DEMO_ARTIST_HANDLE, DEMO_ARTIST_ID, DEMO_ARTIST_NAME, DEMO_CAMPAIGN_ID } from "@/lib/demo";

// Tot ce depinde de artistul demo (numele, handle-ul, hashtag-ul) se citește din baza de date, nu se scrie în cod:
// așa, când se schimbă artistul sau campania, ecranele se schimbă singure. Folosit de /fan, /manager și /dashboard.
export type ArtistInfo = {
  loaded: boolean;
  artistName: string; // artists.name; cât se încarcă sau dacă lipsește: DEMO_ARTIST_NAME din lib/demo.ts
  artistHandle: string; // primul handle din artists.connected_accounts, cu „@”; la fel, cu DEMO_ARTIST_HANDLE ca rezervă
  campaignTitle: string | null; // campaigns.song_title
  hashtag: string | null; // construit din titlul campaniei, de ex. „Hot summer” → „#HotSummer”
  imageUrl: string | null; // artists.image_url (poza din antetul /fan)
  releaseDate: string | null; // campaigns.release_date, „YYYY-MM-DD”
};

const withAt = (handle: string) => (handle.startsWith("@") ? handle : `@${handle}`);

// Valorile de rezervă vin din lib/demo.ts: se văd cât timp se citește baza de date și dacă rândul sau câmpul lipsește.
const FALLBACK_NAME = DEMO_ARTIST_NAME;
const FALLBACK_HANDLE = withAt(DEMO_ARTIST_HANDLE);

const EMPTY: ArtistInfo = { loaded: false, artistName: FALLBACK_NAME, artistHandle: FALLBACK_HANDLE, campaignTitle: null, hashtag: null, imageUrl: null, releaseDate: null };

// În connected_accounts handle-urile sunt pe platformă ({"tiktok": "@inna", …}); le luăm în această ordine.
const HANDLE_ORDER = ["tiktok", "instagram", "facebook", "youtube"];

export function pickHandle(accounts: Record<string, string> | null | undefined): string | null {
  if (!accounts || typeof accounts !== "object") return null;
  const candidates = [...HANDLE_ORDER.map((p) => accounts[p]), ...Object.values(accounts)];
  const found = candidates.find((v) => typeof v === "string" && v.trim().length > 0);
  if (!found) return null;
  const clean = found.trim();
  return withAt(clean);
}

// „Hot summer” → „#HotSummer”: fără diacritice, fiecare cuvânt cu inițială mare, fără spații și semne.
export function hashtagFromTitle(title: string | null | undefined): string | null {
  if (!title) return null;
  const words = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // scoate diacriticele (ă, â, î, ș, ț)
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
  if (words.length === 0) return null;
  return `#${words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("")}`;
}

// Eticheta cerută în descrierea postărilor: „Material oficial de la @handle”.
export function officialLabel(info: ArtistInfo): string {
  return `Material oficial de la ${info.artistHandle}`;
}

// O singură citire pentru toată pagina, oricâte componente cer informația. Un eșec nu se păstrează, ca să se poată încerca din nou.
let cached: ArtistInfo | null = null;
let inflight: Promise<ArtistInfo> | null = null;

function load(): Promise<ArtistInfo> {
  if (cached) return Promise.resolve(cached);
  if (inflight) return inflight;
  if (!supabase) return Promise.resolve({ ...EMPTY, loaded: true });
  const db = supabase;
  inflight = (async () => {
    const [artist, campaign] = await Promise.all([
      db.from("artists").select("name, connected_accounts, image_url").eq("id", DEMO_ARTIST_ID).maybeSingle(),
      db.from("campaigns").select("song_title, release_date").eq("id", DEMO_CAMPAIGN_ID).maybeSingle(),
    ]);
    inflight = null;
    if (artist.error || campaign.error) return { ...EMPTY, loaded: true }; // fără cache: se reîncearcă la următoarea montare
    cached = {
      loaded: true,
      artistName: artist.data?.name?.trim() || FALLBACK_NAME,
      artistHandle: pickHandle(artist.data?.connected_accounts) ?? FALLBACK_HANDLE,
      campaignTitle: campaign.data?.song_title ?? null,
      hashtag: hashtagFromTitle(campaign.data?.song_title),
      imageUrl: artist.data?.image_url ?? null,
      releaseDate: campaign.data?.release_date ?? null,
    };
    return cached;
  })();
  return inflight;
}

export function useArtistInfo(): ArtistInfo {
  const [info, setInfo] = useState<ArtistInfo>(() => cached ?? EMPTY);
  useEffect(() => {
    let alive = true;
    load().then((result) => {
      if (alive) setInfo(result);
    });
    return () => {
      alive = false;
    };
  }, []);
  return info;
}
