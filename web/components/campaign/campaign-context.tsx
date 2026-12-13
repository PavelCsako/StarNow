"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { friendlyError, NOT_CONNECTED, supabase, supabaseConfigured } from "@/lib/supabase";
import { DEMO_CAMPAIGN_ID } from "@/lib/demo";
import type { Artist, Campaign } from "@/lib/types";
import { useArtistScope } from "@/components/auth/use-artist-scope";

// Campania curentă a artistului în lucru, comună pentru ecranele din /artist și /manager.
// Alegerea se ține minte în browser (localStorage), iar implicit e campania demo din seed.sql.
// Artistul vine din useArtistScope(): contul de artist sau de manager vede doar artistul lui (profiles.artist_id),
// iar label-ul vede artistul ales în /label (implicit artista demo).

const STORAGE_KEY = "starnow.artist.campaign";

type CampaignContextValue = {
  artist: Artist | null;
  campaigns: Campaign[];
  campaign: Campaign | null;
  loading: boolean;
  error: string | null;
  select: (id: string) => void;
  reload: () => Promise<Campaign[]>;
};

const CampaignContext = createContext<CampaignContextValue | null>(null);

function readStored(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStored(id: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // fără localStorage (fereastră privată): alegerea ține doar până la refresh
  }
}

type Loaded = { artist: Artist | null; campaigns: Campaign[] } | { error: string };

async function fetchCampaigns(artistId: string): Promise<Loaded> {
  if (!supabase) return { error: NOT_CONNECTED };
  const [artistRes, campaignsRes] = await Promise.all([
    supabase.from("artists").select("*").eq("id", artistId).maybeSingle(),
    supabase.from("campaigns").select("*").eq("artist_id", artistId).order("created_at", { ascending: false }),
  ]);
  const failed = artistRes.error ?? campaignsRes.error;
  if (failed) return { error: friendlyError(failed.message) };
  return { artist: (artistRes.data as Artist | null) ?? null, campaigns: (campaignsRes.data ?? []) as Campaign[] };
}

export function CampaignProvider({ children }: { children: React.ReactNode }) {
  const [artist, setArtist] = useState<Artist | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback((result: Loaded) => {
    setLoading(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    const list = result.campaigns;
    setArtist(result.artist);
    setCampaigns(list);
    setCurrentId((previous) => {
      const wanted = previous ?? readStored();
      if (wanted && list.some((c) => c.id === wanted)) return wanted;
      if (list.some((c) => c.id === DEMO_CAMPAIGN_ID)) return DEMO_CAMPAIGN_ID;
      return list[0]?.id ?? null;
    });
    setError(null);
  }, []);

  const scope = useArtistScope();
  const artistId = scope.artistId;
  const waitingForAuth = !scope.ready;
  const unlinked = scope.unlinked;

  const reload = useCallback(async (): Promise<Campaign[]> => {
    if (!artistId) return [];
    const result = await fetchCampaigns(artistId);
    apply(result);
    return "error" in result ? [] : result.campaigns;
  }, [apply, artistId]);

  useEffect(() => {
    // Datele se citesc doar în browser, după montare: paginile rămân statice la build (Cache Components).
    let cancelled = false;
    if (waitingForAuth || !artistId) return;
    void fetchCampaigns(artistId).then((result) => {
      if (!cancelled) apply(result);
    });
    return () => {
      cancelled = true;
    };
  }, [apply, artistId, waitingForAuth]);

  const select = useCallback((id: string) => {
    setCurrentId(id);
    writeStored(id);
  }, []);

  const value = useMemo<CampaignContextValue>(
    () => ({
      artist,
      campaigns,
      campaign: campaigns.find((c) => c.id === currentId) ?? null,
      loading: !unlinked && (loading || waitingForAuth),
      error: unlinked
        ? scope.managerArtistIds
          ? "Label-ul nu ți-a dat încă niciun artist. Cere-i să te pună pe cardul artiștilor tăi."
          : "Contul tău nu e legat încă de un artist. Cere-i label-ului un cod nou."
        : error,
      select,
      reload,
    }),
    [artist, campaigns, currentId, loading, error, select, reload, unlinked, waitingForAuth, scope.managerArtistIds],
  );

  return <CampaignContext.Provider value={value}>{children}</CampaignContext.Provider>;
}

/** Ca useCampaign(), dar întoarce null în afara unui <CampaignProvider> (de ex. un ecran folosit și în /label). */
export function useOptionalCampaign(): CampaignContextValue | null {
  return useContext(CampaignContext);
}

export function useCampaign(): CampaignContextValue {
  const value = useContext(CampaignContext);
  if (!value) throw new Error("useCampaign() trebuie folosit în interiorul <CampaignProvider>");
  return value;
}
