"use client";

import Link from "next/link";
import { CalendarCheck, Film, History, House, Music, Plus, Scissors, Sparkles, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AUTH_REQUIRED, useAuth } from "@/components/auth/auth-provider";
import { useArtistScope } from "@/components/auth/use-artist-scope";
import { CampaignProvider, useCampaign } from "@/components/campaign/campaign-context";
import { CampaignSelect } from "@/components/campaign/campaign-select";
import { JobWatcher } from "@/components/campaign/job-watcher";
import { ArtistBadge, SectionHeader } from "@/components/layout/section-header";

// Drop-ul e la manager; artistul face videoclipurile și își vede rezultatele (Acasă și Rezultate).
// Ordinea e drumul unei lansări: piesa și filmările, bucățile din piesă, clipurile, calendarul, apoi rezultatele.
const TABS = [
  { href: "/artist", label: "Acasă", exact: true, icon: House },
  { href: "/artist/noi", label: "Reel-uri noi", icon: Sparkles },
  { href: "/artist/campanie", label: "Piesa și filmările", icon: Music },
  { href: "/artist/snippeturi", label: "Snippeturi", icon: Scissors },
  { href: "/artist/clipuri", label: "Clipuri", icon: Film },
  { href: "/artist/calendar", label: "Calendar", icon: CalendarCheck },
  { href: "/artist/rezultate", label: "Rezultate", icon: TrendingUp },
  { href: "/artist/istoric", label: "Istoric", icon: History },
] as const;

export function ArtistShell({ children }: { children: React.ReactNode }) {
  return (
    <CampaignProvider>
      <JobWatcher />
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
