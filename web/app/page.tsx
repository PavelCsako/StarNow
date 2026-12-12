import { DotField } from "@/components/layout/dot-field";
import { HubSections } from "@/components/layout/hub-sections";

// Prima pagină: doar numele și cele patru zone, peste punctele care se mișcă (și răspund la cursor).
export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <DotField />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-10 px-5 py-16">
        <h1 className="font-display text-[clamp(5rem,17vw,15rem)] leading-[0.82] uppercase">StarNow</h1>
        <HubSections />
      </main>
    </div>
  );
}
