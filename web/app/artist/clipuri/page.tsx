import type { Metadata } from "next";
import { CampaignGate } from "../_components/campaign-gate";
import { ClipBoard } from "./_components/clip-board";

export const metadata: Metadata = { title: "Clipuri" };

export default function ClipsPage() {
  return (
    <CampaignGate>
      <ClipBoard />
    </CampaignGate>
  );
}
