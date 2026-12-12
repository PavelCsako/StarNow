import type { Metadata } from "next";
import { CampaignForm } from "../_components/campaign-form";
import { CampaignGate } from "@/components/campaign/campaign-gate";

export const metadata: Metadata = { title: "Piesa și filmările" };

export default function CampaignPage() {
  return (
    <CampaignGate>
      <CampaignForm mode="edit" />
    </CampaignGate>
  );
}
