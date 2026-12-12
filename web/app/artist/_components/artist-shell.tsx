"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AUTH_REQUIRED, useAuth } from "@/components/auth/auth-provider";
import { useArtistScope } from "@/components/auth/use-artist-scope";
import { CampaignProvider, useCampaign } from "@/components/campaign/campaign-context";
import { CampaignSelect } from "@/components/campaign/campaign-select";
import { ArtistBadge, SectionHeader } from "@/components/layout/section-header";

// Drop-ul e la manager; artistul face videoclipurile și își vede rezultatele (Acasă și Rezultate).
const TABS = [
  { href: "/artist", label: "Acasă", exact: true },
  { href: "/artist/campanie", label: "1 · Piesa și filmările" },
  { href: "/artist/snippeturi", label: "2 · Snippeturi" },
  { href: "/artist/clipuri", label: "Clipuri" },
  { href: "/artist/calendar", label: "3 · Calendar" },
  { href: "/artist/rezultate", label: "Rezultate" },
  { href: "/artist/istoric", label: "Istoric" },
] as const;

export function ArtistShell({ children }: { children: React.ReactNode }) {
  return (
    <CampaignProvider>
      <div className="flex min-h-full flex-col">
        <Header />
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:py-8">{children}</main>
      </div>
    </CampaignProvider>
  );
}

function Header() {
  const { artist } = useCampaign();
  const { chosenByLabel } = useArtistScope();
  const { profile } = useAuth();
  const note = AUTH_REQUIRED && chosenByLabel && profile?.role === "admin" ? "vizualizare label" : undefined;

  return (
    <SectionHeader
      kind="artist"
      sticky
      title={artist ? <ArtistBadge name={artist.name} imageUrl={artist.image_url} kind="artist" note={note} /> : null}
      tabs={TABS}
      actions={
        <>
          <CampaignSelect />
          <Button asChild size="sm" variant="outline">
            <Link href="/artist/campanie/noua">
              <Plus data-icon="inline-start" />
              Campanie nouă
            </Link>
          </Button>
        </>
      }
    />
  );
}
