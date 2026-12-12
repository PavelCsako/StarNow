import type { Metadata } from "next";
import { ArtistShell } from "./_components/artist-shell";

export const metadata: Metadata = {
  title: { template: "%s · StarNow Artist", default: "StarNow Artist" },
};

// Zona artistului (Vlad): ecranele 1–3 din README și „Trimite drop”.
// Datele se citesc în componente client, din Supabase, după ce pagina se deschide.
export default function ArtistLayout({ children }: { children: React.ReactNode }) {
  return <ArtistShell>{children}</ArtistShell>;
}
