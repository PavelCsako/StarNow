"use client";

import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";

// Bucățile comune ale paginii de acces: codul afișat mare + QR, copierea și data ultimei intrări.

/** Linkul din QR: pagina de login cu codul completat (după #, deci nu ajunge în log-urile serverului). */
export const codeLink = (code: string) => `${window.location.origin}/login#cod=${encodeURIComponent(code)}`;

export function formatLogin(iso: string | null) {
  if (!iso) return "încă nu a intrat";
  return new Date(iso).toLocaleString("ro-RO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export async function copyText(text: string, ok: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(ok);
  } catch {
    toast.error("Nu am putut copia");
  }
}

/** Codul mare, monospace, plus QR-ul care deschide login-ul cu codul completat. */
export function CodeReveal({ code, link, title, accent = "border-role-label/60" }: { code: string; link: string; title: string; accent?: string }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <p className={`w-full rounded-lg border bg-muted px-3 py-3 text-center font-mono text-xl font-semibold tracking-wider break-all select-all ${accent}`}>{code}</p>
      <div className="rounded-xl bg-white p-2">
        <QRCodeSVG value={link} size={168} marginSize={1} title={title} />
      </div>
      <p className="text-center text-xs text-muted-foreground">Scanat cu telefonul, QR-ul îl conectează direct.</p>
    </div>
  );
}
