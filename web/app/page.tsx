import { ArtistMarquee } from "@/components/layout/artist-marquee";
import { DotField } from "@/components/layout/dot-field";
import { HubSections } from "@/components/layout/hub-sections";
import { ThemeToggle } from "@/components/theme-toggle";

// Prima pagină, pe un singur ecran (fără scroll): o bandă cu artiștii Global Records sus, la mijloc numele și
// cele patru zone, încă o bandă jos, totul peste punctele care se mișcă (și răspund la cursor).
export default function Home() {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <DotField />
      <ThemeToggle className="absolute top-3 right-3 z-10 sm:top-4 sm:right-4" />
      <main className="flex flex-1 flex-col justify-center gap-[clamp(0.6rem,2.2vh,1.6rem)] py-[clamp(0.6rem,2.6vh,1.75rem)]">
        <ArtistMarquee>
          <section className="mx-auto flex w-full max-w-5xl flex-col items-center gap-[clamp(0.6rem,2vh,1.4rem)] px-4 text-center">
            <div className="flex flex-col items-center">
              <h1 className="font-display text-[clamp(3rem,min(12vw,13.5vh),8.5rem)] leading-[0.86] uppercase">StarNow</h1>
              <p className="mt-1 text-[clamp(0.85rem,1.9vh,1.15rem)] font-medium tracking-[0.08em] text-muted-foreground">
                by Global Records
              </p>
            </div>
            <HubSections compact />
          </section>
        </ArtistMarquee>
      </main>
    </div>
  );
}
