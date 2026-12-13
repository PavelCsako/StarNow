"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { friendlyError, supabase } from "@/lib/supabase";
import { useArtistScope } from "@/components/auth/use-artist-scope";
import type { FanPage } from "@/lib/types";

const HIGHLIGHT_MS = 6000; // cât timp rămâne evidențiată o aplicare nouă

// Hook pentru ecranul managerului: toate fan page-urile artistului, ținute la zi prin Realtime.
// `onNewPage` e chemat o singură dată pentru fiecare pagină nouă apărută după prima încărcare (de ex. o aplicare din QR).
export function useFanPages(onNewPage: (page: FanPage) => void) {
  const { artistId } = useArtistScope();
  const [pages, setPages] = useState<FanPage[]>([]);
  const [freshIds, setFreshIds] = useState<string[]>([]); // paginile evidențiate acum
  const [connected, setConnected] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // „Acum”, în stare, ca randarea să rămână curată. Pornește de la 0 (Next.js interzice Date.now() la pre-randare);
  // nicio carte nu se desenează până nu se termină prima citire, care setează ora reală.
  const [now, setNow] = useState(0);

  // ID-urile văzute deja. null = prima încărcare: ce există deja nu e „nou”.
  const known = useRef<Set<string> | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const onNewPageRef = useRef(onNewPage);
  useEffect(() => {
    onNewPageRef.current = onNewPage;
  });

  const fetchAll = useCallback(async () => {
    if (!supabase || !artistId) return;
    const { data, error: fetchError } = await supabase
      .from("fan_pages")
      .select("*")
      .eq("artist_id", artistId)
      .order("created_at", { ascending: false });
    if (fetchError) {
      setError(friendlyError(fetchError.message));
      return;
    }
    setError(null);
    const list = data as FanPage[];

    if (known.current) {
      const fresh = list.filter((p) => !known.current!.has(p.id));
      if (fresh.length > 0) {
        const ids = fresh.map((p) => p.id);
        setFreshIds((prev) => [...prev, ...ids]);
        // După câteva secunde, evidențierea dispare.
        timers.current.push(
          setTimeout(() => setFreshIds((prev) => prev.filter((id) => !ids.includes(id))), HIGHLIGHT_MS),
        );
        for (const p of fresh) onNewPageRef.current(p);
      }
    }
    known.current = new Set(list.map((p) => p.id));

    setPages(list);
    setNow(Date.now());
    setLoaded(true);
  }, [artistId]);

  useEffect(() => {
    if (!supabase || !artistId) return;
    const db = supabase;
    // Artist nou: ce a fost citit pentru altul nu mai e „cunoscut”, iar prima încărcare nu evidențiază nimic.
    known.current = null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPages([]);
    setFreshIds([]);
    setLoaded(false);
    fetchAll();

    // Ca la drop-uri: „Conectat” apare abia după mesajul „system” „Subscribed to PostgreSQL”.
    const channel = db
      .channel(`manager-fan-pages-${artistId}`)
      .on("system", {}, (p) => {
        if (p.extension === "postgres_changes" && p.status === "ok") setConnected(true);
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "fan_pages", filter: `artist_id=eq.${artistId}` },
        () => fetchAll(),
      )
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") setConnected(false);
      });

    // Rezerva: dacă un eveniment se pierde, la 5 secunde tot aflăm de aplicare.
    const poll = setInterval(fetchAll, 5000);
    const pending = timers.current;

    return () => {
      clearInterval(poll);
      pending.forEach(clearTimeout);
      db.removeChannel(channel);
    };
  }, [fetchAll, artistId]);

  return { pages, freshIds, connected, loaded, error, now, refresh: fetchAll };
}
