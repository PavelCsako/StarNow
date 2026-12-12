"use client";

import { Copy, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Qr, useApplyUrl } from "@/components/manager/apply-qr";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

// Codul QR al artistului: duce la pagina de aplicare a fan page-urilor (/fan). Artistul îl pune pe story,
// fan page-urile scanează, aplică și acceptă acordul, apoi managerul le aprobă (zona Manager → Fan page-uri).

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Linkul e copiat");
  } catch {
    toast.error("Nu am putut copia linkul", { description: text });
  }
}

/** Cardul „Comunitatea ta” de pe pagina artistului. */
export function CommunityCard({ artistName, onStory }: { artistName: string; onStory: () => void }) {
  const { applyUrl } = useApplyUrl();
  return (
    <aside className="flex flex-col gap-4 rounded-[20px] border border-line bg-card p-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading">Comunitatea ta</h2>
        <p className="text-sm text-muted-foreground">
          Pune codul pe story. Fan page-urile lui {artistName} scanează, aplică și acceptă acordul, apoi primesc kitul oficial.
        </p>
      </div>
      {applyUrl ? (
        <Qr url={applyUrl} className="aspect-square w-full max-w-56" />
      ) : (
        <div className="aspect-square w-full max-w-56 animate-pulse rounded-xl bg-muted" aria-label="Se încarcă codul QR" />
      )}
      <p className="text-xs break-all text-muted-foreground">{applyUrl || "…"}</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onStory} disabled={!applyUrl}>
          <QrCode data-icon="inline-start" />
          Fă-l story
        </Button>
        <Button variant="outline" onClick={() => void copy(applyUrl)} disabled={!applyUrl}>
          <Copy data-icon="inline-start" />
          Copiază linkul
        </Button>
      </div>
    </aside>
  );
}

/** Fereastra cu imaginea de story (9:16): numele artistului, invitația și codul QR. */
export function StoryDialog({ artistName, open, onOpenChange }: { artistName: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { applyUrl } = useApplyUrl();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[96vh] overflow-y-auto sm:max-w-md">
        <DialogTitle className="font-display text-3xl font-normal uppercase">Codul tău pentru story</DialogTitle>
        <DialogDescription>Fă un screenshot și pune-l pe story, sau trimite linkul fan page-urilor.</DialogDescription>
        <div
          className="mx-auto grid aspect-[9/16] w-full max-w-[300px] content-between gap-4 overflow-hidden rounded-[22px] p-5 text-white"
          style={{
            background:
              "radial-gradient(80% 60% at 20% 10%, rgba(60,179,113,.8), transparent 70%), radial-gradient(70% 60% at 90% 90%, rgba(34,139,34,.8), transparent 70%), #000",
          }}
        >
          <div className="flex flex-col gap-3">
            <p className="font-display text-[clamp(3rem,14vw,5rem)] leading-[0.9] uppercase [overflow-wrap:anywhere]">{artistName}</p>
            <p className="text-[15px] leading-snug">
              Ai un fan page? Intră în comunitatea mea și primește materiale oficiale înaintea tuturor.
            </p>
          </div>
          {applyUrl && <Qr url={applyUrl} className="w-full" />}
          <p className="text-xs break-all opacity-80">{applyUrl.replace(/^https?:\/\//, "")}</p>
        </div>
        <Button onClick={() => void copy(applyUrl)} disabled={!applyUrl} className="justify-self-center">
          <Copy data-icon="inline-start" />
          Copiază linkul
        </Button>
      </DialogContent>
    </Dialog>
  );
}
