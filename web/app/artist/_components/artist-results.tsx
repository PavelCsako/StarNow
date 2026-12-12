"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useCampaign } from "@/components/campaign/campaign-context";
import { ArtistDashboard } from "@/components/label/artist-dashboard";
import type { RosterArtist } from "@/components/label/roster";
import { fictionalStats } from "@/lib/fictional";

// „Rezultatele tale”: același dashboard pe care label-ul îl vede despre artist (/label → artistul),
// cu statisticile fictive generate pentru demo. Rezultatele campaniei curente, cu fan page-urile, sunt în tabul Rezultate.
export function ArtistResults() {
  const { artist } = useCampaign();
  const roster = useMemo<RosterArtist | null>(
    () =>
      artist
        ? {
            id: artist.id,
            name: artist.name,
            slug: artist.slug ?? null,
            image_url: artist.image_url ?? null,
            profile_url: artist.profile_url ?? null,
            label: artist.label ?? null,
          }
        : null,
    [artist],
  );
  const stats = useMemo(() => (roster ? fictionalStats(roster) : null), [roster]);
  if (!roster || !stats) return null;

  return (
    <section className="flex flex-col gap-3 pt-4" aria-label="Rezultatele tale">
      <p className="text-sm text-muted-foreground">
        Același dashboard îl vede și label-ul despre tine. Cum merge campania curentă, cu fiecare fan page, vezi în{" "}
        <Link href="/artist/rezultate" className="text-brand underline-offset-4 hover:underline">
          Rezultate
        </Link>
        .
      </p>
      <ArtistDashboard self artist={roster} stats={stats} />
    </section>
  );
}
