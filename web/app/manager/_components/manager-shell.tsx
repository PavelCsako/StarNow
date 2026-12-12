"use client";

import { useAuth } from "@/components/auth/auth-provider";
import { useArtistScope } from "@/components/auth/use-artist-scope";
import { CampaignProvider, useCampaign } from "@/components/campaign/campaign-context";
import { CampaignSelect } from "@/components/campaign/campaign-select";
import { ArtistBadge, SectionHeader } from "@/components/layout/section-header";

const TABS = [
  { href: "/manager", label: "Fan page-uri", exact: true },
  { href: "/manager/drop", label: "Drop" },
  { href: "/manager/rezultate", label: "Rezultate" },
] as const;

function Header() {
  const { artist } = useCampaign();
  const { chosenByLabel } = useArtistScope();
  const { profile } = useAuth();
  const byLabel = chosenByLabel && profile?.role === "admin";
  return (
    <SectionHeader
      kind="manager"
      tabs={TABS}
      title={artist ? <ArtistBadge name={artist.name} imageUrl={artist.image_url} kind="manager" note={byLabel ? "ales de label" : undefined} /> : undefined}
      actions={<CampaignSelect />}
    />
  );
}

export function ManagerShell({ children }: { children: React.ReactNode }) {
  return (
    <CampaignProvider>
      <div className="flex min-h-full flex-col">
        <Header />
        {children}
      </div>
    </CampaignProvider>
  );
}
