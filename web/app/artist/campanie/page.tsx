import type { Metadata } from "next";
import { CampaignForm } from "../_components/campaign-form";
import { CampaignGate } from "../_components/campaign-gate";

export const metadata: Metadata = { title: "Piesa și filmările" };

export default function CampaignPage() {
  return (
    <CampaignGate>
      <CampaignForm mode="edit" />
    </CampaignGate>
  );
}
