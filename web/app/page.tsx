import { ArtistMarquee } from "@/components/layout/artist-marquee";
import { DotField } from "@/components/layout/dot-field";
import { HubSections } from "@/components/layout/hub-sections";
import { ThemeToggle } from "@/components/theme-toggle";

// Prima pagină: numele în colț, tema, colajul cu artiștii Global Records și cele patru zone,
// peste punctele care se mișcă (și răspund la cursor).
export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <DotField />
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 pt-5">
        <h1 className="font-display text-[clamp(2.6rem,5.5vw,4.5rem)] leading-none uppercase">StarNow</h1>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 flex-col justify-center gap-10 py-10">
        <ArtistMarquee />
        <div className="mx-auto w-full max-w-6xl px-5">
          <HubSections />
        </div>
      </main>
    </div>
  );
}
