"use client";

import { Send, TrendingUp, Users } from "lucide-react";
import { AUTH_REQUIRED, useAuth } from "@/components/auth/auth-provider";
import { setScopeArtist, useArtistScope, useManagerArtists } from "@/components/auth/use-artist-scope";
import { CampaignProvider, useCampaign } from "@/components/campaign/campaign-context";
import { CampaignSelect } from "@/components/campaign/campaign-select";
import { ArtistBadge, SectionHeader } from "@/components/layout/section-header";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const TABS = [
  { href: "/manager", label: "Fan page-uri", exact: true, icon: Users },
  { href: "/manager/drop", label: "Drop", icon: Send },
  { href: "/manager/rezultate", label: "Rezultate", icon: TrendingUp },
] as const;

/** Managerul coordonează mai mulți artiști: îl alege pe cel la care lucrează. Apare doar dacă are cel puțin doi. */
function ArtistSwitcher() {
  const { profile } = useAuth();
  const { artistId } = useArtistScope();
  const artists = useManagerArtists(AUTH_REQUIRED && profile?.role === "manager" ? (profile.manager_id ?? null) : null);
  if (!artists || artists.length < 2 || !artistId) return null;
  return (
    <Select value={artistId} onValueChange={setScopeArtist}>
      <SelectTrigger size="sm" className="max-w-52 border-role-manager/50" aria-label="Artistul la care lucrezi">
        <SelectValue placeholder="Alege artistul" />
      </SelectTrigger>
      <SelectContent position="popper" align="end">
        {artists.map((a) => (
          <SelectItem key={a.id} value={a.id}>
            {a.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Header() {
  const { artist } = useCampaign();
  const { chosenByLabel, managerArtistIds } = useArtistScope();
  const { profile } = useAuth();
  const byLabel = chosenByLabel && profile?.role === "admin";
  const count = managerArtistIds?.length ?? 0;
  const note = byLabel ? "ales de label" : count > 1 ? `din ${count} artiști ai tăi` : undefined;
  return (
    <SectionHeader
      kind="manager"
      tabs={TABS}
      title={artist ? <ArtistBadge name={artist.name} imageUrl={artist.image_url} kind="manager" note={note} /> : undefined}
      actions={
        <>
          <ArtistSwitcher />
          <CampaignSelect />
        </>
      }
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
