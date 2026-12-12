"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { DEMO_CAMPAIGN_ID } from "@/lib/demo";
import type { Drop, DropDelivery, PostingWindow } from "@/lib/types";

// Un drop împreună cu livrarea LUI către pagina mea (livrarea are fișierele mele și watermark-ul meu).
export type MyDrop = { drop: Drop; delivery: DropDelivery };

// Hook = o bucată reutilizabilă de stare + logică. Ține drop-urile, ferestrele de postare și starea
// conexiunii Realtime pentru o pagină. `onNewDrop` e chemat o singură dată pentru fiecare drop nou primit.
export function useDrops(fanPageId: string, onNewDrop: (drop: Drop) => void) {
  const [items, setItems] = useState<MyDrop[]>([]);
  const [windows, setWindows] = useState<PostingWindow[]>([]);
  const [connected, setConnected] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // „Acum”, actualizat la fiecare citire. Îl ținem în stare ca randarea să rămână curată (fără Date.now() în ea).
  const [now, setNow] = useState(() => Date.now());

  // ID-urile livrărilor deja văzute. null = prima încărcare: ce există deja nu e „drop nou”.
  const known = useRef<Set<string> | null>(null);

  // Păstrăm cea mai nouă versiune a funcției într-un ref, ca schimbarea ei să nu redeschidă canalul Realtime.
  const onNewDropRef = useRef(onNewDrop);
  useEffect(() => {
    onNewDropRef.current = onNewDrop;
  });

  const fetchAll = useCallback(async () => {
    if (!supabase) return;
    const [dropsRes, deliveriesRes, windowsRes] = await Promise.all([
      supabase
        .from("drops")
        .select("*")
        .eq("campaign_id", DEMO_CAMPAIGN_ID)
        .order("created_at", { ascending: false }),
      supabase.from("drop_deliveries").select("*").eq("fan_page_id", fanPageId),
      supabase
        .from("posting_windows")
        .select("*")
        .eq("campaign_id", DEMO_CAMPAIGN_ID)
        .order("starts_at", { ascending: true }),
    ]);
    const failed = dropsRes.error ?? deliveriesRes.error ?? windowsRes.error;
    if (failed) {
      setError(failed.message);
      return;
    }
    setError(null);

    const drops = dropsRes.data as Drop[];
    const deliveries = deliveriesRes.data as DropDelivery[];
    // Arătăm doar drop-urile care au o livrare pentru pagina mea; altfel n-aș avea ce descărca.
    const mine: MyDrop[] = [];
    for (const drop of drops) {
      const delivery = deliveries.find((d) => d.drop_id === drop.id);
      if (delivery) mine.push({ drop, delivery });
    }

    // Anunțăm livrările noi. Una al cărei drop nu a apărut încă în citire rămâne „nevăzută”
    // și e anunțată la următoarea citire (Realtime sau cea de rezervă, la 5 secunde).
    const seen = new Set(mine.map((m) => m.delivery.id));
    if (known.current) {
      for (const m of mine) {
        if (!known.current.has(m.delivery.id)) onNewDropRef.current(m.drop);
      }
    }
    known.current = seen;

    setItems(mine);
    setWindows(windowsRes.data as PostingWindow[]);
    setNow(Date.now());
    setLoaded(true);
  }, [fanPageId]);

  useEffect(() => {
    if (!supabase) return;
    const db = supabase;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAll();

    // Ascultarea abia pornește după mesajul „system” „Subscribed to PostgreSQL” (1–3 secunde).
    // Până atunci ce se inserează nu ajunge, deci „Conectat” apare doar după el.
    const channel = db
      .channel(`drops-${fanPageId}`)
      .on("system", {}, (p) => {
        if (p.extension === "postgres_changes" && p.status === "ok") setConnected(true);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "drops" }, () => fetchAll())
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "drop_deliveries", filter: `fan_page_id=eq.${fanPageId}` },
        () => fetchAll(),
      )
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") setConnected(false);
      });

    // Rezerva: dacă un eveniment Realtime se pierde, la 5 secunde tot aflăm de drop.
    const timer = setInterval(fetchAll, 5000);

    return () => {
      clearInterval(timer);
      db.removeChannel(channel);
    };
  }, [fanPageId, fetchAll]);

  return { items, windows, connected, loaded, error, now };
}
