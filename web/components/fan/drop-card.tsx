"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DEMO_ARTIST_HANDLE } from "@/lib/demo";
import { supabase } from "@/lib/supabase";
import { CopyCaption } from "./copy-caption";
import { useReached } from "./countdown";
import { KitSnippet, KitVideo } from "./kit-media";
import type { MyDrop } from "./use-drops";

const SIGNED_URL_SECONDS = 48 * 60 * 60; // linkuri valabile 48 de ore

export function formatDate(iso: string) {
  return new Date(iso).toLocaleString("ro-RO", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bucharest", // aceeași oră pe orice telefon
  });
}

// Bucket-ul se numește „kits”, iar Storage vrea calea din interiorul lui.
const inBucket = (path: string) => path.replace(/^kits\//, "");
const isAudio = (path: string) => /\.(mp3|m4a|wav)$/i.test(path);

// Un drop: briefingul, galeria de clipuri, snippetul și descrierea de copiat.
export function DropCard({ item, now, snippetOpensAt }: { item: MyDrop; now: number; snippetOpensAt: number | null }) {
  const { drop, delivery } = item;
  const [busy, setBusy] = useState(false);
  const [urls, setUrls] = useState<Record<string, string | null>>({});
  const [downloaded, setDownloaded] = useState(Boolean(delivery.downloaded_at));
  const unlocked = useReached(snippetOpensAt);

  const expired = new Date(drop.expires_at).getTime() < now;
  const embargoed = drop.embargo_until ? new Date(drop.embargo_until).getTime() > now : false;
  const files = Array.isArray(delivery.files) ? delivery.files : [];
  const videos = files.filter((f) => !isAudio(f));
  const audios = files.filter(isAudio);
  // Ce se poate deschide acum. Snippetul blocat nu primește link deloc.
  const open = expired ? [] : [...videos, ...(unlocked ? audios : [])];

  // Lista se compară ca text: hook-ul recitește drop-urile la 5 secunde, iar linkuri noi ar reporni clipurile.
  const openKey = open.join("|");
  useEffect(() => {
    if (!supabase || !openKey) return;
    const paths = openKey.split("|");
    let alive = true;
    supabase.storage
      .from("kits")
      .createSignedUrls(paths.map(inBucket), SIGNED_URL_SECONDS)
      .then(({ data }) => {
        if (!alive) return;
        setUrls(Object.fromEntries(paths.map((p, i) => [p, data?.[i]?.error ? null : (data?.[i]?.signedUrl ?? null)])));
      });
    return () => {
      alive = false;
    };
  }, [openKey]);

  // Aducem fișierele întâi și le salvăm din memorie: cu linkuri directe, o descărcare o întrerupea pe cealaltă.
  async function download(paths: string[]) {
    if (!supabase || busy || paths.length === 0) return;
    setBusy(true);
    const db = supabase;
    let saved = 0;
    for (const path of paths) {
      const { data } = await db.storage.from("kits").download(inBucket(path));
      if (!data) {
        toast.error("Un fișier e indisponibil");
        continue;
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(data);
      // Nume ușor de găsit în galerie, în loc de ID-ul din Storage.
      const name = isAudio(path) ? "snippet" : `clip-${videos.indexOf(path) + 1}`;
      link.download = `${DEMO_ARTIST_HANDLE}-${name}.${path.split(".").pop()}`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      saved += 1;
      await new Promise((resolve) => setTimeout(resolve, 500)); // telefonul refuză fișiere venite deodată
    }
    setBusy(false);
    if (saved > 0 && !downloaded) {
      setDownloaded(true);
      void db.from("drop_deliveries").update({ downloaded_at: new Date().toISOString() }).eq("id", delivery.id);
    }
  }

  const available = open.filter((p) => urls[p]);

  return (
    <Card className={expired ? "opacity-50" : undefined}>
      <CardHeader>
        {drop.description && (
          <div className="mb-2 rounded-lg border-l-4 border-brand bg-brand/10 p-3">
            <p className="text-xs font-semibold text-brand uppercase">Brief creativ</p>
            <p className="text-sm whitespace-pre-line">{drop.description}</p>
          </div>
        )}
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="wrap-anywhere">{drop.title}</CardTitle>
          {expired ? <Badge variant="outline">Expirat</Badge> : downloaded ? <Badge>Descărcat</Badge> : null}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-xs text-muted-foreground">
          {expired ? "A expirat la" : "Valabil până la"} {formatDate(drop.expires_at)}
        </p>
        {embargoed && drop.embargo_until && (
          <p className="text-sm text-brand">Poți posta de la {formatDate(drop.embargo_until)}.</p>
        )}
        {videos.length > 0 && (
          <p className="text-sm font-semibold text-brand">
            Exclusiv: nepostat nicăieri · {videos.length} {videos.length === 1 ? "scenă" : "scene"}
          </p>
        )}
        {videos.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            {videos.map((path, i) => (
              <KitVideo
                key={path}
                number={i + 1}
                url={expired ? undefined : urls[path]}
                disabled={expired || busy}
                onDownload={() => download([path])}
              />
            ))}
          </div>
        )}
        {audios.map((path) => (
          <KitSnippet
            key={path}
            url={expired ? undefined : urls[path]}
            disabled={expired || busy}
            onDownload={() => download([path])}
            unlocked={unlocked}
            opensAt={snippetOpensAt}
            opensLabel={
              snippetOpensAt === null
                ? "Se deschide în ziua lansării."
                : `Se deschide la ${formatDate(new Date(snippetOpensAt).toISOString())}.`
            }
          />
        ))}
        {files.length === 0 && <p className="text-sm text-muted-foreground">Fără fișiere în acest drop.</p>}
        {files.length > 0 && !expired && (
          <Button size="lg" disabled={busy || available.length === 0} onClick={() => download(available)} className="h-12 text-base">
            <Download data-icon="inline-start" /> {busy ? "Se descarcă…" : "Descarcă tot kitul"}
          </Button>
        )}
        {!expired && <CopyCaption />}
      </CardContent>
    </Card>
  );
}
