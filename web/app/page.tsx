import Link from "next/link";
import { ArtistMarquee } from "@/components/layout/artist-marquee";
import { HubSections } from "@/components/layout/hub-sections";
import { NightSky } from "@/components/layout/night-sky";
import { StarLogo } from "@/components/layout/star-logo";
import { ThemeToggle } from "@/components/theme-toggle";

// Prima pagină, pe un singur ecran (fără scroll), varianta „Aurora și constelații” din planșa de design:
// cerul cu aurora verde-violet și constelațiile, o bandă cu artiștii Global Records sus și una jos,
// la mijloc numele și cele patru zone. Tema de zi și de noapte rămâne (butonul din colț).
export default function Home() {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <div className="sn-sky" aria-hidden="true" />
      <div className="sn-aurora" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <NightSky />
      <ThemeToggle className="absolute top-3 right-3 z-10 bg-background/40 backdrop-blur sm:top-4 sm:right-4" />
      <main className="flex flex-1 flex-col justify-center gap-[clamp(1rem,5vh,3.5rem)] py-[clamp(0.75rem,3vh,2rem)]">
        <ArtistMarquee>
          <section className="mx-auto flex w-full max-w-5xl flex-col items-center gap-[clamp(0.75rem,2.4vh,1.6rem)] px-4 text-center">
            <div className="flex flex-col items-center">
              <StarLogo title="Logo StarNow" className="mb-[clamp(0.4rem,1.4vh,1rem)] size-[clamp(2.75rem,7vh,4.5rem)]" />
              <h1 className="sn-aurora-text font-display text-[clamp(3rem,min(12vw,13.5vh),8.5rem)] leading-[0.9] uppercase">StarNow</h1>
              <p className="mt-1.5 text-[clamp(0.85rem,1.9vh,1.15rem)] font-medium tracking-[0.12em] text-muted-foreground">
                by Global Records
              </p>
            </div>
            <HubSections compact />
            <Link href="/login" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Ai un cont sau un cod de la label? Intră cu el
            </Link>
          </section>
        </ArtistMarquee>
      </main>
    </div>
  );
}
