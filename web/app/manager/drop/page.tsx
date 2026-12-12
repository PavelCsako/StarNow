import type { Metadata } from "next";
import { CampaignGate } from "@/components/campaign/campaign-gate";
import { DropSender } from "./_components/drop-sender";

export const metadata: Metadata = { title: "Drop" };

export default function DropPage() {
  return (
    <CampaignGate roles={["admin", "manager"]}>
      <DropSender />
    </CampaignGate>
  );
}
