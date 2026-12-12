import Link from "next/link";
import { FanApp } from "@/components/fan/fan-app";
import { FAN_ACCENT } from "@/components/fan/fan-theme";
import { ThemeToggle } from "@/components/theme-toggle";

// /fan: aplicația de pe telefon. Toată logica (aplicare, așteptare, drop-uri) stă în componenta client FanApp.
// Antetul arată ca al celorlalte zone (sticlă, eticheta zonei, butonul de temă), fără taburi de zonă și fără cont.
export default function FanPage() {
  return (
    <div className={`${FAN_ACCENT} flex min-h-full flex-col`}>
      {/* Fundalul zonei: aurora violet (globals.css → .sn-fan-sky), ca fan page-urile să aibă culoarea lor. */}
      <div className="sn-fan-sky" aria-hidden="true" />
      <header className="sn-glass sticky top-0 z-30 border-b border-line">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-5 py-3">
          <Link href="/" className="font-display text-[26px] leading-none tracking-wide text-foreground uppercase">
            StarNow
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs font-semibold text-role-fan">
            <span className="size-2 rounded-full bg-role-fan" aria-hidden />
            Fan page
          </span>
          <ThemeToggle className="ml-auto" />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-5 py-8 sm:py-10">
        <FanApp />
      </main>
    </div>
  );
}
