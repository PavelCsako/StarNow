"use client";

import { useEffect, useState } from "react";
import { NOT_CONNECTED, supabase, supabaseConfigured } from "@/lib/supabase";
import { DEMO_CAMPAIGN_ID } from "@/lib/demo";

type Counts = { campaign: string | null; fanPages: number; clips: number };

// Verificare rapidă că web/.env.local e completat și că schema + datele fictive sunt în Supabase.
export function ConnectionCheck() {
  const [counts, setCounts] = useState<Counts | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const db = supabase;
    (async () => {
      const [campaign, fanPages, clips] = await Promise.all([
        db.from("campaigns").select("song_title").eq("id", DEMO_CAMPAIGN_ID).maybeSingle(),
        db.from("fan_pages").select("id", { count: "exact", head: true }),
        db.from("clips").select("id", { count: "exact", head: true }),
      ]);
      const failed = campaign.error ?? fanPages.error ?? clips.error;
      if (failed) {
        setError(failed.message);
        return;
      }
      setCounts({
        campaign: campaign.data?.song_title ?? null,
        fanPages: fanPages.count ?? 0,
        clips: clips.count ?? 0,
      });
    })();
  }, []);

  if (!supabaseConfigured) {
    return (
      <p className="rounded-2xl border border-line bg-card p-4 text-sm text-muted-foreground">
        {NOT_CONNECTED}
      </p>
    );
  }
  if (error) {
    return (
      <p className="rounded-lg border border-destructive/50 bg-card p-4 text-sm text-destructive">
        Datele nu sunt pregătite încă. Încearcă din nou în câteva momente.
      </p>
    );
  }
  if (!counts) {
    return <p className="text-sm text-muted-foreground">Se verifică conexiunea…</p>;
  }
  return (
    <p className="rounded-2xl border border-line bg-card p-4 text-sm">
      <span className="text-brand">● Conectat.</span> Campania demo:{" "}
      <b>{counts.campaign ?? "nu e pregătită încă"}</b> · {counts.fanPages} fan page-uri ·{" "}
      {counts.clips} clipuri
    </p>
  );
}
