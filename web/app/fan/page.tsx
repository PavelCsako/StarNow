import Link from "next/link";
import { FanApp } from "@/components/fan/fan-app";
import { FAN_ACCENT } from "@/components/fan/fan-theme";

// /fan: aplicația de pe telefon. Toată logica (aplicare, așteptare, drop-uri) stă în componenta client FanApp.
// Antetul arată ca al celorlalte zone (components/layout/section-header.tsx), fără taburi de zonă și fără cont.
export default function FanPage() {
  return (
    <div className={`${FAN_ACCENT} flex min-h-full flex-col`}>
      <header className="border-b border-line">
        <div className="h-1 w-full bg-brand" aria-hidden />
        <div className="mx-auto flex w-full max-w-md items-center gap-3 px-4 py-3">
          <Link href="/" className="font-heading text-lg font-semibold text-foreground">
            Star<span className="text-[#3cb371]">Now</span>
          </Link>
          <span className="rounded-full border border-brand/50 bg-brand/10 px-2.5 py-0.5 text-xs font-semibold tracking-wider text-brand uppercase">
            Fan page
          </span>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-6">
        <FanApp />
      </main>
    </div>
  );
}
