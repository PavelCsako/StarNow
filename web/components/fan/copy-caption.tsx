"use client";

import { toast } from "sonner";
import { Copy, Music } from "lucide-react";
import { Button } from "@/components/ui/button";
import { hashtagFromTitle, officialLabel, useArtistInfo } from "./use-artist-info";

// navigator.clipboard există doar pe https și localhost; pe telefon, la http://IP:3000, copiem printr-un <textarea>.
async function copyText(text: string) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* încercăm varianta veche */
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.readOnly = true;
  area.className = "fixed opacity-0";
  document.body.append(area);
  area.select();
  area.setSelectionRange(0, text.length);
  const ok = document.execCommand("copy");
  area.remove();
  return ok;
}

// Descrierea gata de lipit: eticheta de material oficial și cele două hashtag-uri (artist, piesă).
export function CopyCaption() {
  const info = useArtistInfo();
  const title = info.campaignTitle ? `${info.artistName} · ${info.campaignTitle}` : info.artistName;
  const hashtags = [hashtagFromTitle(info.artistName), info.hashtag].filter(Boolean).join(" ");
  const caption = `${title} 💚\n${officialLabel(info)}\n${hashtags}`;

  async function copy() {
    if (await copyText(caption)) toast.success("Copiat. Adaugă și textul tău înainte să postezi.");
    else toast.error("Nu am putut copia. Ține apăsat pe text și copiază-l.");
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="rounded-lg bg-muted p-3 text-sm whitespace-pre-line select-all">{caption}</p>
      <Button size="lg" variant="outline" onClick={copy} className="h-12 text-base">
        <Copy data-icon="inline-start" /> Copiază caption + hashtag
      </Button>
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Music className="size-4 shrink-0 text-brand" />
        Folosește sunetul oficial din bibliotecă, nu piesa urcată ca audio propriu.
      </p>
    </div>
  );
}
