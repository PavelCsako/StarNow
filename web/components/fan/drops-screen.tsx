"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/lib/supabase";
import { DEMO_CAMPAIGN_ID } from "@/lib/demo";
import type { Drop } from "@/lib/types";
import { DropCard, formatDate } from "./drop-card";
import { officialLabel, useArtistInfo, type ArtistInfo } from "./use-artist-info";
import { useDevFlag } from "./use-dev-flag";
import { useDrops } from "./use-drops";

const ALLOWED_LABELS: Record<string, string> = { kit: "Kit", snippet: "Snippet" };

// Pe scurt, ghidul din plan/algoritmi.md → „Ce înseamnă pentru fan page-uri”. Eticheta vine din baza de date.
function buildGuide(info: ArtistInfo) {
  return [
    "Adaugă text propriu și montează în stilul paginii tale. Nu repostezi clipul gata făcut.",
    "Fiecare pagină primește altă combinație de scene, deci nu posta scena identică cu alte pagini.",
    "Pe TikTok și Instagram folosește sunetul oficial din bibliotecă, nu piesa urcată ca audio propriu.",
    "Maximum 3–5 hashtag-uri specifice: artistul, piesa, campania.",
    `Pune eticheta „${officialLabel(info)}” și postează și conținut propriu, nu doar din kit.`,
  ];
}

// Ecranul 7: drop-urile primite, în timp real.
export function DropsScreen({
  fanPageId,
  handle,
  onNewDrop,
}: {
  fanPageId: string;
  handle: string;
  onNewDrop?: () => void;
}) {
  const [banner, setBanner] = useState<string | null>(null);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dev = useDevFlag(); // butonul de test apare doar cu ?dev=1
  const info = useArtistInfo();
  const artist = info.artistName ?? "artist";
  const guide = buildGuide(info);
  const [sending, setSending] = useState(false);

  // Chemat de hook când vine un drop nou: notificare + banner animat care dispare după 8 secunde.
  const handleNewDrop = useCallback((drop: Drop) => {
    toast.success(`Ai primit un drop de la ${artist}`, { description: drop.title });
    setBanner(drop.title);
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
    bannerTimer.current = setTimeout(() => setBanner(null), 8000);
    onNewDrop?.(); // anunță taburile, ca să arate punctul pe „Drop-uri” dacă ești pe alt tab
  }, [onNewDrop, artist]);
  useEffect(
    () => () => {
      if (bannerTimer.current) clearTimeout(bannerTimer.current);
    },
    [],
  );

  const { items, windows, connected, loaded, error, now } = useDrops(fanPageId, handleNewDrop);

  // Doar pentru teste (?dev=1): inserează un drop și livrarea lui către pagina mea, ca la „Trimite drop” al lui Vlad.
  async function sendTestDrop() {
    if (!supabase || sending) return;
    setSending(true);
    const { data: drop, error: dropError } = await supabase
      .from("drops")
      .insert({
        campaign_id: DEMO_CAMPAIGN_ID,
        title: `[TEST] Drop ${new Date().toLocaleTimeString("ro-RO")}`,
        description: "Trimis din butonul de test (?dev=1)",
        files: ["kits/demo/bts_01.mp4"],
      })
      .select("id")
      .single();
    if (dropError || !drop) {
      setSending(false);
      toast.error(`Test eșuat: ${dropError?.message ?? "răspuns gol"}`);
      return;
    }
    const { error: deliveryError } = await supabase.from("drop_deliveries").insert({
      drop_id: drop.id,
      fan_page_id: fanPageId,
      files: [`kits/${drop.id}/${fanPageId}/bts_01.mp4`],
    });
    setSending(false);
    if (deliveryError) toast.error(`Livrarea de test a eșuat: ${deliveryError.message}`);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Pagina <b className="text-foreground">{handle}</b>
        </p>
        <Badge variant="outline" className={connected ? "border-brand text-brand" : "text-muted-foreground"}>
          {connected ? "● Conectat" : "Se conectează…"}
        </Badge>
      </div>

      {banner && (
        <div
          role="status"
          className="animate-pulse rounded-xl border-2 border-brand bg-brand/15 p-4 text-center"
        >
          <p className="font-heading text-lg font-semibold text-brand">Ai primit un drop de la {artist}</p>
          <p className="text-sm">{banner}</p>
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-destructive/50 p-3 text-sm text-destructive">
          Nu pot citi drop-urile: {error}
        </p>
      )}

      <Card className="border border-line">
        <CardHeader>
          <CardTitle className="font-heading text-lg">Când ai voie să postezi</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {windows.length === 0 && <p className="text-sm text-muted-foreground">Nicio fereastră setată încă.</p>}
          {windows.map((w) => {
            const open = new Date(w.starts_at).getTime() <= now && now <= new Date(w.ends_at).getTime();
            const upcoming = new Date(w.starts_at).getTime() > now;
            return (
              <div key={w.id} className="flex flex-col gap-1 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  {w.allowed.map((a) => (
                    <Badge key={a}>{ALLOWED_LABELS[a] ?? a}</Badge>
                  ))}
                  <span className={open ? "font-medium text-brand" : "text-muted-foreground"}>
                    {open ? "Poți posta acum" : upcoming ? `De la ${formatDate(w.starts_at)}` : "Fereastră încheiată"}
                  </span>
                </div>
                {w.note && <p className="text-muted-foreground">{w.note}</p>}
              </div>
            );
          })}
        </CardContent>
      </Card>

      <details className="rounded-xl border border-line bg-card p-4 text-sm">
        <summary className="cursor-pointer font-heading text-base font-semibold">Ghid de postare</summary>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          {guide.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      </details>

      <h2 className="font-heading text-xl font-semibold">Drop-uri</h2>
      {!loaded && <div className="h-32 animate-pulse rounded-xl bg-muted" />}
      {loaded && items.length === 0 && (
        <Card className="border border-line">
          <CardHeader>
            <CardDescription>
              Niciun drop încă. Când {artist} trimite unul, apare aici singur: nu trebuie să reîncarci pagina.
            </CardDescription>
          </CardHeader>
        </Card>
      )}
      {items.map((item) => (
        <DropCard key={item.delivery.id} item={item} now={now} />
      ))}

      {dev && (
        <Button variant="outline" size="lg" disabled={sending} onClick={sendTestDrop} className="h-12">
          {sending ? "Se trimite…" : "Trimite drop de test"}
        </Button>
      )}
    </div>
  );
}
