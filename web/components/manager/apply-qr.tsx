"use client";

import { useSyncExternalStore } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

// Adresa la care rulează pagina. Pe server nu există `window`, așa că întoarcem "" acolo;
// în browser citim adresa reală. Abonarea e goală, fiindcă adresa nu se schimbă cât stă pagina deschisă.
const subscribe = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

// Linkul de aplicare (…/fan), folosit de QR și de mesajul „Invită”.
// Pe localhost, telefoanele nu pot intra: dacă NEXT_PUBLIC_SITE_URL e setat, îl folosim pe el.
export function useApplyUrl() {
  const origin = useSyncExternalStore(subscribe, getOrigin, getServerOrigin);
  const isLocal = origin.includes("localhost") || origin.includes("127.0.0.1");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "") || "";
  const base = isLocal && siteUrl ? siteUrl : origin;
  return { applyUrl: base ? `${base}/fan` : "", isLocal, siteUrl };
}

// Fundal alb și margine (marginSize), ca QR-ul să se scaneze ușor și pe tema întunecată.
export function Qr({ url, className }: { url: string; className?: string }) {
  return (
    <div className={`rounded-xl bg-white p-3 ${className ?? ""}`}>
      <QRCodeSVG value={url} size={512} marginSize={2} level="M" className="h-full w-full" />
    </div>
  );
}

// QR-ul de aplicare din bara de sus a ecranului managerului, plus butonul care îl deschide pe tot ecranul (pentru proiector).
export function ApplyQr() {
  const { applyUrl, isLocal, siteUrl } = useApplyUrl();

  return (
    <div className="flex items-center gap-4">
      {applyUrl ? (
        <Qr url={applyUrl} className="size-36 shrink-0" />
      ) : (
        <div className="size-36 shrink-0 animate-pulse rounded-xl bg-muted" aria-label="Se încarcă QR-ul" />
      )}

      <div className="flex min-w-0 flex-col gap-2">
        <p className="font-heading text-lg font-semibold leading-tight">Aplicare prin QR</p>
        <p className="break-all text-sm text-muted-foreground">{applyUrl || "…"}</p>

        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline" size="lg" disabled={!applyUrl} className="h-11 w-fit text-base">
              QR pe tot ecranul
            </Button>
          </DialogTrigger>
          <DialogContent className="flex max-h-[96vh] w-[min(96vw,96vh)] max-w-none flex-col items-center gap-4 p-6 sm:max-w-none">
            <DialogTitle className="font-heading text-3xl">Scanează și aplică</DialogTitle>
            <DialogDescription className="sr-only">QR spre pagina de aplicare a fan page-urilor</DialogDescription>
            {applyUrl && <Qr url={applyUrl} className="aspect-square w-[min(60vh,80vw)]" />}
            <p className="break-all text-center font-heading text-2xl font-semibold text-brand">{applyUrl}</p>
          </DialogContent>
        </Dialog>

        {isLocal && (
          <p role="alert" className="max-w-sm rounded-lg border border-destructive/50 p-2 text-xs text-destructive">
            {siteUrl
              ? `Rulezi pe localhost, unde telefoanele nu pot intra. QR-ul folosește NEXT_PUBLIC_SITE_URL.`
              : "Rulezi pe localhost: telefoanele nu pot deschide această adresă. Deschide pagina pe linkul Vercel sau pe IP-ul laptopului, sau setează NEXT_PUBLIC_SITE_URL în .env.local."}
          </p>
        )}
      </div>
    </div>
  );
}
