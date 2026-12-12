"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { DEMO_ARTIST_ID, DEMO_CAMPAIGN_ID } from "@/lib/demo";
import type { Artist, Campaign } from "@/lib/types";
import { AUTH_REQUIRED, useAuth } from "@/components/auth/auth-provider";

// Campania curentă a artistului, comună pentru toate ecranele din /artist.
// Alegerea se ține minte în browser (localStorage), iar implicit e campania demo din seed.sql.
// Cu conturi (NEXT_PUBLIC_AUTH_REQUIRED=true), un artist vede doar campaniile lui (profiles.artist_id);
// adminul și modul fără conturi lucrează pe artistul demo.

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
  if (!supabase) return { error: "Lipsesc cheile Supabase" };
  const [artistRes, campaignsRes] = await Promise.all([
    supabase.from("artists").select("*").eq("id", artistId).maybeSingle(),
    supabase.from("campaigns").select("*").eq("artist_id", artistId).order("created_at", { ascending: false }),
  ]);
  const failed = artistRes.error ?? campaignsRes.error;
  if (failed) return { error: failed.message };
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

  const { profile, loading: authLoading } = useAuth();
  const artistId = AUTH_REQUIRED && profile?.role === "artist" ? profile.artist_id : DEMO_ARTIST_ID;
  const waitingForAuth = AUTH_REQUIRED && authLoading;
  const unlinked = AUTH_REQUIRED && !authLoading && profile?.role === "artist" && !profile.artist_id;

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
      error: unlinked ? "Contul tău nu e legat încă de un artist. Cere-i managerului." : error,
      select,
      reload,
    }),
    [artist, campaigns, currentId, loading, error, select, reload, unlinked, waitingForAuth],
  );

  return <CampaignContext.Provider value={value}>{children}</CampaignContext.Provider>;
}

export function useCampaign(): CampaignContextValue {
  const value = useContext(CampaignContext);
  if (!value) throw new Error("useCampaign() trebuie folosit în interiorul <CampaignProvider>");
  return value;
}
