"use client";

import { useSyncExternalStore } from "react";
import { QRCodeSVG } from "qrcode.react";

// Adresa la care rulează pagina. Pe server nu există `window`, așa că întoarcem "" acolo;
// în browser citim adresa reală. Abonarea e goală, fiindcă adresa nu se schimbă cât stă pagina deschisă.
const subscribe = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

// QR spre /fan, afișat mare pe ecranul managerului, ca juriul să-l scaneze de pe proiector.
export function ApplyQr() {
  const origin = useSyncExternalStore(subscribe, getOrigin, getServerOrigin);

  // Un telefon nu poate deschide „localhost”: pentru el, localhost e telefonul însuși, nu laptopul.
  const isLocal = origin.includes("localhost") || origin.includes("127.0.0.1");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "") || "";
  const base = isLocal && siteUrl ? siteUrl : origin;
  const applyUrl = base ? `${base}/fan` : "";

  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-line bg-card p-6">
      <h2 className="font-heading text-xl font-semibold">Aplică ca fan page</h2>

      {isLocal && (
        <p
          role="alert"
          className="max-w-sm rounded-lg border border-destructive/50 p-3 text-sm text-destructive"
        >
          {siteUrl
            ? `Rulezi pe localhost, unde telefoanele nu pot intra. QR-ul folosește adresa din NEXT_PUBLIC_SITE_URL: ${siteUrl}`
            : "Rulezi pe localhost: telefoanele nu pot deschide această adresă, deci QR-ul nu va merge. Deschide pagina pe linkul Vercel sau pe IP-ul laptopului, sau setează NEXT_PUBLIC_SITE_URL în .env.local."}
        </p>
      )}

      {applyUrl ? (
        // Fundal alb și margine (marginSize), ca QR-ul să fie ușor de scanat și pe tema întunecată.
        <div className="rounded-lg bg-white p-3">
          <QRCodeSVG value={applyUrl} size={288} marginSize={2} level="M" />
        </div>
      ) : (
        <div className="size-72 animate-pulse rounded-lg bg-muted" aria-label="Se încarcă QR-ul" />
      )}

      <p className="break-all text-center text-sm text-muted-foreground">{applyUrl || "…"}</p>
    </div>
  );
}
