"use client";

import { useCampaign } from "@/components/campaign/campaign-context";

// Titlul ecranului fan page-urilor, cu numele artistului gestionat.
export function ManagerHeading() {
  const { artist } = useCampaign();
  return (
    <h1 className="font-heading text-4xl font-semibold">
      {artist ? `Fan page-urile lui ${artist.name}` : "Fan page-uri"}
    </h1>
  );
}
