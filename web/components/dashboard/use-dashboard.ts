"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { DEMO_ARTIST_ID, DEMO_CAMPAIGN_ID } from "@/lib/demo";
import type { Stat } from "@/lib/types";
import type { DashboardInput } from "./metrics";

// PostgREST întoarce implicit maximum 1000 de rânduri; cerem explicit mai multe, ca simulările să nu fie tăiate.
const STATS_LIMIT = 5000;

// Hook pentru dashboard: citește datele campaniei și le ține la zi.
// Realtime pe `stats` aduce rândurile noi imediat; la 5 secunde citim totul din nou, ca rezervă.
export function useDashboard() {
  const [data, setData] = useState<DashboardInput | null>(null);
  const [campaignTitle, setCampaignTitle] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    if (!supabase) return;
    const { data: rows, error: statsError } = await supabase
      .from("stats")
      .select("*")
      .eq("campaign_id", DEMO_CAMPAIGN_ID)
      .order("captured_at", { ascending: true })
      .range(0, STATS_LIMIT - 1);
    if (statsError) {
      setError(statsError.message);
      return;
    }
    setError(null);
    setData((prev) => (prev ? { ...prev, stats: rows as Stat[] } : prev));
  }, []);

  const fetchAll = useCallback(async () => {
    if (!supabase) return;
    const db = supabase;
    const [stats, pages, deliveries, uploads, scheduled, clips, snippets, campaign] = await Promise.all([
      db.from("stats").select("*").eq("campaign_id", DEMO_CAMPAIGN_ID).order("captured_at", { ascending: true }).range(0, STATS_LIMIT - 1),
      db.from("fan_pages").select("id, handle, platform, status").eq("artist_id", DEMO_ARTIST_ID),
      db.from("drop_deliveries").select("fan_page_id, downloaded_at"),
      db.from("uploads").select("fan_page_id").eq("campaign_id", DEMO_CAMPAIGN_ID),
      db.from("scheduled_posts").select("status").eq("campaign_id", DEMO_CAMPAIGN_ID),
      db.from("clips").select("id, snippet_id, file_song").eq("campaign_id", DEMO_CAMPAIGN_ID),
      db.from("snippets").select("id, type, label").eq("campaign_id", DEMO_CAMPAIGN_ID),
      db.from("campaigns").select("song_title").eq("id", DEMO_CAMPAIGN_ID).maybeSingle(),
    ]);
    const failed = [stats, pages, deliveries, uploads, scheduled, clips, snippets, campaign].find((r) => r.error);
    if (failed?.error) {
      setError(failed.error.message);
      return;
    }
    setError(null);
    setCampaignTitle(campaign.data?.song_title ?? null);
    setData({
      stats: stats.data as Stat[],
      fanPages: pages.data as DashboardInput["fanPages"],
      deliveries: deliveries.data as DashboardInput["deliveries"],
      uploads: uploads.data as DashboardInput["uploads"],
      scheduled: scheduled.data as DashboardInput["scheduled"],
      clips: clips.data as DashboardInput["clips"],
      snippets: snippets.data as DashboardInput["snippets"],
    });
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const db = supabase;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAll();

    // „Conectat” apare abia după mesajul „system” „Subscribed to PostgreSQL”, ca pe celelalte ecrane.
    const channel = db
      .channel("dashboard-stats")
      .on("system", {}, (p) => {
        if (p.extension === "postgres_changes" && p.status === "ok") setConnected(true);
      })
      // Orice rând nou (sau șters) în `stats` → citim din nou doar statisticile.
      .on("postgres_changes", { event: "*", schema: "public", table: "stats" }, () => fetchStats())
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") setConnected(false);
      });

    const poll = setInterval(fetchAll, 5000);
    return () => {
      clearInterval(poll);
      db.removeChannel(channel);
    };
  }, [fetchAll, fetchStats]);

  return { data, campaignTitle, connected, error };
}
