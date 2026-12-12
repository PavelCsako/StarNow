import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";

export const metadata: Metadata = { title: "Rezultate" };

// Ecranul 5 (fostul /dashboard), acum tab în manager. Îl construiește Alex în Faza 3.
const SECTIONS = [
  ["Privire generală", "Postări publicate, vizualizări și interacțiuni în timp, cont oficial vs. fan page-uri, folosiri ale sunetului oficial"],
  ["Top clipuri", "Clasament după vizualizări, share-uri sau like-uri (stats.clip_id), comparat la același timp de la publicare"],
  ["Pagina unui clip", "De unde vine (filmarea, scena, snippetul), unde a fost postat și cum au evoluat rezultatele"],
  ["Fan page-urile", "Cine a primit drop-ul, cine a descărcat, cine a postat și cu ce rezultat"],
  ["Impact", "Ore economisite (ipoteză) și valoarea echivalentă a promovării (estimare)"],
] as const;

export default function ResultsPage() {
  return (
    <AuthGate roles={["admin", "artist"]}>
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-6">
      <h1 className="font-heading text-4xl font-semibold">Rezultate</h1>
      <p className="text-sm text-muted-foreground">
        În lucru (Alex, Faza 3). Fostul dashboard, mutat aici: îl văd managerul și artistul.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {SECTIONS.map(([title, text]) => (
          <li key={title} className="rounded-xl border border-line bg-card p-4">
            <p className="font-medium">{title}</p>
            <p className="text-sm text-muted-foreground">{text}</p>
          </li>
        ))}
      </ul>
    </main>
    </AuthGate>
  );
}
