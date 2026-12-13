"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { bucharestIso } from "@/app/artist/calendar/_components/schedule";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { friendlyError, supabase } from "@/lib/supabase";
import { DEMO_CAMPAIGN_ID } from "@/lib/demo";
import { listFiles } from "@/lib/storage";
import type { Drop } from "@/lib/types";
import { Countdown, useReached } from "./countdown";
import { DropCard, formatDate } from "./drop-card";
import { DropCelebration } from "./drop-celebration";
import { officialLabel, useArtistInfo, type ArtistInfo } from "./use-artist-info";
import { useDevFlag } from "./use-dev-flag";
import { useDrops } from "./use-drops";

const ALLOWED_LABELS: Record<string, string> = { kit: "Kit", snippet: "Snippet" };

// Pe scurt, ghidul din plan/algoritmi.md → „Ce înseamnă pentru fan page-uri”. Eticheta vine din baza de date.
function buildGuide(info: ArtistInfo) {
  return [
    "Reel-urile marcate „Reel gata de postat” sunt editate deja: le poți posta așa cum sunt, cu descrierea ta.",
    "Scenele din kit le montezi în stilul paginii tale, cu text propriu.",
    "Paginile primesc combinații diferite de scene, deci nu posta scena identică cu alte pagini.",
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
  const [celebrating, setCelebrating] = useState<Drop | null>(null); // drop-ul de pe ecranul de sărbătoare
  const [arrivedId, setArrivedId] = useState<string | null>(null); // cardul care „aterizează” după el
  const arrivedCard = useRef<HTMLDivElement>(null);
  const dev = useDevFlag(); // butonul de test apare doar cu ?dev=1
  const info = useArtistInfo();
  const artist = info.artistName;
  const guide = buildGuide(info);
  const [sending, setSending] = useState(false);

  // Chemat de hook când vine un drop nou. Dacă vin mai multe deodată, îl arătăm pe cel mai recent.
  const handleNewDrop = useCallback((drop: Drop) => {
    setCelebrating((prev) => (prev && prev.created_at > drop.created_at ? prev : drop));
    onNewDrop?.(); // anunță taburile, ca să arate punctul pe „Drop-uri” dacă ești pe alt tab
  }, [onNewDrop]);

  // Ecranul se închide: cardul drop-ului intră animat și pagina derulează până la el.
  const celebratingId = celebrating?.id ?? null;
  const finishCelebration = useCallback(() => {
    setArrivedId(celebratingId);
    setCelebrating(null);
  }, [celebratingId]);
  useEffect(() => {
    if (!arrivedId) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    arrivedCard.current?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  }, [arrivedId]);

  const { items, windows, connected, loaded, error, now } = useDrops(fanPageId, handleNewDrop);

  // Lansarea: miezul nopții (ora României) din data campaniei. Snippetul: prima fereastră care îl permite, altfel lansarea.
  const releaseAt = info.releaseDate ? new Date(bucharestIso(info.releaseDate, 0)).getTime() : null;
  const released = useReached(releaseAt);
  const snippetWindow = windows.find((w) => w.allowed.includes("snippet"));
  const snippetOpensAt = snippetWindow ? new Date(snippetWindow.starts_at).getTime() : releaseAt;

  // Doar pentru teste (?dev=1): inserează un drop și livrarea lui către pagina mea, ca la „Trimite drop” al lui Vlad.
  async function sendTestDrop() {
    if (!supabase || sending) return;
    setSending(true);
    // Fișierele reale din kit (ca la „Trimite drop”): până la 4 scene și snippetul, dacă sunt randate.
    const [scenes, kit] = await Promise.all([
      listFiles("kits", `${DEMO_CAMPAIGN_ID}/scenes`),
      listFiles("kits", DEMO_CAMPAIGN_ID),
    ]);
    const files = [
      ...scenes.filter((f) => f.name.endsWith(".mp4")).slice(0, 4).map((f) => `kits/${DEMO_CAMPAIGN_ID}/scenes/${f.name}`),
      ...(kit.some((f) => f.name === "snippet.mp3") ? [`kits/${DEMO_CAMPAIGN_ID}/snippet.mp3`] : []),
    ];
    const { data: drop, error: dropError } = await supabase
      .from("drops")
      .insert({
        campaign_id: DEMO_CAMPAIGN_ID,
        title: `[TEST] Drop ${new Date().toLocaleTimeString("ro-RO")}`,
        description: "Arată un moment din culise, cu reacția ta. Trimis din butonul de test (?dev=1).",
        files,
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
      files,
    });
    setSending(false);
    if (deliveryError) toast.error(`Livrarea de test a eșuat: ${friendlyError(deliveryError.message)}`);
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

      {celebrating && (
        <DropCelebration key={celebrating.id} artist={artist} title={celebrating.title} onDone={finishCelebration} />
      )}

      {error && (
        <p className="rounded-lg border border-destructive/50 p-3 text-sm text-destructive">
          Nu pot citi drop-urile: {error}
        </p>
      )}

      <h2 className="font-heading text-xl font-semibold">Drop-uri</h2>
      {!loaded && <div className="h-32 animate-pulse rounded-xl bg-muted" />}
      {loaded && items.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              {released ? "Piesa a ieșit" : `Până la lansarea „${info.campaignTitle ?? "piesei"}”`}
            </CardTitle>
            <CardDescription>
              Primul drop de la {artist} apare aici singur: nu trebuie să reîncarci pagina.
            </CardDescription>
          </CardHeader>
          {releaseAt !== null && !released && (
            <CardContent>
              <Countdown target={releaseAt} />
            </CardContent>
          )}
        </Card>
      )}
      {items.map((item) => (
        // Două straturi: derulăm la cel din afară, animăm pe cel din interior (un element micșorat ar strica poziția).
        <div key={item.delivery.id} ref={item.drop.id === arrivedId ? arrivedCard : undefined}>
          <div
            className={
              item.drop.id === arrivedId
                ? "motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-90 motion-safe:duration-700"
                : undefined
            }
          >
            <DropCard item={item} now={now} snippetOpensAt={snippetOpensAt} />
          </div>
        </div>
      ))}

      <details className="rounded-xl bg-card p-4 text-sm ring-1 ring-foreground/10">
        <summary className="cursor-pointer font-heading text-base font-semibold">Când ai voie să postezi</summary>
        <div className="mt-3 flex flex-col gap-3">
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
        </div>
      </details>

      <details className="rounded-xl bg-card p-4 text-sm ring-1 ring-foreground/10">
        <summary className="cursor-pointer font-heading text-base font-semibold">Ghid de postare</summary>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          {guide.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      </details>

      {dev && (
        <Button variant="outline" size="lg" disabled={sending} onClick={sendTestDrop} className="h-12">
          {sending ? "Se trimite…" : "Trimite drop de test"}
        </Button>
      )}
    </div>
  );
}
