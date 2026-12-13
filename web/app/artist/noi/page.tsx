import type { Metadata } from "next";
import { CampaignGate } from "@/components/campaign/campaign-gate";
import { NewReels } from "./_components/new-reels";

export const metadata: Metadata = { title: "Reel-uri noi" };

export default function NewReelsPage() {
  return (
    <CampaignGate>
      <NewReels />
    </CampaignGate>
  );
}
