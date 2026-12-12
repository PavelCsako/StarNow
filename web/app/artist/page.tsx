import type { Metadata } from "next";
import { CampaignGate } from "@/components/campaign/campaign-gate";
import { CampaignOverview } from "./_components/campaign-overview";

export const metadata: Metadata = { title: "Campania" };

export default function ArtistPage() {
  return (
    <CampaignGate>
      <CampaignOverview />
    </CampaignGate>
  );
}
