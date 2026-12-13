"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { friendlyError, supabase } from "@/lib/supabase";
import { DEMO_CAMPAIGN_ID } from "@/lib/demo";
import type { Platform } from "@/lib/types";

const LIVE_TAG = "live-demo"; // reset_demo.sql șterge rândurile cu acest post_url
const INTERVAL_MS = 3000;
const MAX_ROWS = 40; // plafon, ca simularea să nu umple baza dacă uiți să o oprești

const between = (min: number, max: number) => Math.floor(min + Math.random() * (max - min));

// Un rând de statistici cu aceleași proporții ca în seed.sql (like-uri ~8-9%, comentarii ~1,5%, share-uri ~2-2,5%, sunet ~0,4%).
function fakeRow(views: number, base: { account_type: "official" | "fan_page"; fan_page_id: string | null; platform: Platform }) {
  return {
    campaign_id: DEMO_CAMPAIGN_ID,
    ...base,
    post_url: LIVE_TAG,
    views,
    likes: Math.round(views * (0.08 + Math.random() * 0.012)),
    comments: Math.round(views * 0.015),
    shares: Math.round(views * (0.02 + Math.random() * 0.005)),
    sound_uses: Math.round(views * 0.004),
  };
}

// Butoane discrete pentru demo: „Simulează” inserează rânduri noi în `stats` la câteva secunde (cifrele cresc live pe ecran),
// iar „Șterge simulările” șterge doar rândurile marcate cu post_url = „live-demo”.
export function SimulateButton({ fanPages }: { fanPages: { id: string; platform: Platform }[] }) {
  const [running, setRunning] = useState(false);
  const [inserted, setInserted] = useState(0);
  const [clearing, setClearing] = useState(false);

  // Cele mai noi pagini aprobate, într-un ref, ca intervalul să nu se repornească la fiecare actualizare a listei.
  const pagesRef = useRef(fanPages);
  useEffect(() => {
    pagesRef.current = fanPages;
  });
  const total = useRef(0);

  useEffect(() => {
    if (!running || !supabase) return;
    const db = supabase;
    let busy = false;

    const timer = setInterval(async () => {
      if (busy) return; // nu suprapunem două inserări
      busy = true;
      const pages = pagesRef.current;
      const rows = [];
      for (let i = between(1, 3); i > 0; i--) {
        // ~40% cont oficial, ~60% o pagină aprobată aleasă la întâmplare (dacă n-avem pagini, doar oficial).
        if (pages.length === 0 || Math.random() < 0.4) {
          rows.push(fakeRow(between(2000, 9000), { account_type: "official", fan_page_id: null, platform: Math.random() < 0.5 ? "tiktok" : "instagram" }));
        } else {
          const page = pages[between(0, pages.length)];
          rows.push(fakeRow(between(800, 6000), { account_type: "fan_page", fan_page_id: page.id, platform: page.platform }));
        }
      }
      const { error } = await db.from("stats").insert(rows);
      busy = false;
      if (error) {
        toast.error(`Simularea s-a oprit: ${friendlyError(error.message)}`);
        setRunning(false);
        return;
      }
      total.current += rows.length;
      setInserted(total.current);
      if (total.current >= MAX_ROWS) {
        toast.info(`Simularea s-a oprit după ${total.current} rânduri.`);
        setRunning(false);
      }
    }, INTERVAL_MS);

    // Se oprește singură la ieșirea din pagină.
    return () => clearInterval(timer);
  }, [running]);

  async function clear() {
    if (!supabase || clearing) return;
    setClearing(true);
    const { data, error } = await supabase
      .from("stats")
      .delete()
      .eq("campaign_id", DEMO_CAMPAIGN_ID)
      .eq("post_url", LIVE_TAG)
      .select("id");
    setClearing(false);
    if (error) {
      toast.error(`Nu s-au putut șterge simulările: ${friendlyError(error.message)}`);
      return;
    }
    total.current = 0;
    setInserted(0);
    toast.success(`${data?.length ?? 0} rânduri simulate șterse`);
  }

  const ghost = "h-8 px-2 text-xs text-muted-foreground opacity-60 hover:opacity-100";
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="sm"
        className={ghost}
        onClick={() => {
          if (!running) {
            total.current = 0; // plafonul de 40 de rânduri e pe fiecare pornire
            setInserted(0);
          }
          setRunning(!running);
        }}
      >
        {running ? `Oprește (${inserted})` : "Simulează"}
      </Button>
      <Button variant="ghost" size="sm" className={ghost} disabled={running || clearing} onClick={clear}>
        Șterge simulările
      </Button>
    </div>
  );
}
