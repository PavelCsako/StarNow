import type { Metadata } from "next";
import { CampaignForm } from "../../_components/campaign-form";
import { CampaignGate } from "../../_components/campaign-gate";

export const metadata: Metadata = { title: "Campanie nouă" };

export default function NewCampaignPage() {
  return (
    <CampaignGate allowEmpty>
      <CampaignForm mode="new" />
    </CampaignGate>
  );
}
