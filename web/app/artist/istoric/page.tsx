import type { Metadata } from "next";
import { CampaignGate } from "@/components/campaign/campaign-gate";
import { History } from "./_components/history";

export const metadata: Metadata = { title: "Istoricul videoclipurilor" };

export default function HistoryPage() {
  return (
    <CampaignGate allowEmpty>
      <History />
    </CampaignGate>
  );
}
