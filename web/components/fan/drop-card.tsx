"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/lib/supabase";
import type { MyDrop } from "./use-drops";

const SIGNED_URL_SECONDS = 48 * 60 * 60; // linkuri valabile 48 de ore

export function formatDate(iso: string) {
  return new Date(iso).toLocaleString("ro-RO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

// „kits/abc/x.mp4” -> „x.mp4”, ca să arătăm doar numele fișierului.
const fileName = (path: string) => path.split("/").pop() ?? path;

// Un drop: titlu, descriere, termen de expirare și câte un buton de descărcare pentru fiecare fișier al meu.
export function DropCard({ item, now }: { item: MyDrop; now: number }) {
  const { drop, delivery } = item;
  const [busy, setBusy] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const [downloaded, setDownloaded] = useState(Boolean(delivery.downloaded_at));

  const expired = new Date(drop.expires_at).getTime() < now;
  const embargoed = drop.embargo_until ? new Date(drop.embargo_until).getTime() > now : false;
  const files = Array.isArray(delivery.files) ? delivery.files : [];

  async function download(path: string) {
    if (!supabase || busy) return;
    setBusy(path);
    // Linkul se creează în momentul apăsării, ca să fie mereu proaspăt. Bucket-ul se numește „kits”,
    // deci scoatem prefixul „kits/” din cale: createSignedUrl vrea calea din interiorul bucket-ului.
    const { data, error } = await supabase.storage
      .from("kits")
      .createSignedUrl(path.replace(/^kits\//, ""), SIGNED_URL_SECONDS, { download: true });
    setBusy(null);
    if (error || !data) {
      setUnavailable((prev) => [...prev, path]);
      toast.error("Fișier indisponibil");
      return;
    }
    if (!downloaded) {
      setDownloaded(true);
      void supabase
        .from("drop_deliveries")
        .update({ downloaded_at: new Date().toISOString() })
        .eq("id", delivery.id);
    }
    window.location.assign(data.signedUrl);
  }

  return (
    <Card className={`border border-line ${expired ? "opacity-50" : ""}`}>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="font-heading text-lg">{drop.title}</CardTitle>
          {expired ? <Badge variant="outline">Expirat</Badge> : downloaded ? <Badge>Descărcat</Badge> : null}
        </div>
        {drop.description && <CardDescription>{drop.description}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-xs text-muted-foreground">
          {expired ? "A expirat la" : "Valabil până la"} {formatDate(drop.expires_at)}
        </p>
        {embargoed && drop.embargo_until && (
          <p className="text-sm text-brand">Poți posta de la {formatDate(drop.embargo_until)}.</p>
        )}
        {files.map((path) => {
          const missing = unavailable.includes(path);
          return (
            <Button
              key={path}
              size="lg"
              variant="outline"
              disabled={expired || missing || busy !== null}
              onClick={() => download(path)}
              className="h-12 justify-between text-base"
            >
              <span className="truncate">{fileName(path)}</span>
              <span className="text-xs text-muted-foreground">
                {missing ? "Fișier indisponibil" : busy === path ? "Se pregătește…" : "Descarcă"}
              </span>
            </Button>
          );
        })}
        {files.length === 0 && <p className="text-sm text-muted-foreground">Fără fișiere în acest drop.</p>}
      </CardContent>
    </Card>
  );
}
