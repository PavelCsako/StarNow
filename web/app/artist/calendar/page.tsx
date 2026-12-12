import type { Metadata } from "next";
import { CampaignGate } from "@/components/campaign/campaign-gate";
import { CampaignCalendar } from "./_components/campaign-calendar";

export const metadata: Metadata = { title: "Calendar" };

export default function CalendarPage() {
  return (
    <CampaignGate>
      <CampaignCalendar />
    </CampaignGate>
  );
}
