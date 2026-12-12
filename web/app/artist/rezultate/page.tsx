import type { Metadata } from "next";
import { CampaignGate } from "@/components/campaign/campaign-gate";
import { DashboardScreen } from "@/components/dashboard/dashboard-screen";

export const metadata: Metadata = { title: "Rezultate" };

// Același ecran ca /manager/rezultate: cum merge campania curentă, cu postările oficiale și cu fan page-urile.
// Artistul vede aici succesul fan page-urilor lui, nu doar al contului oficial.
export default function ArtistResultsPage() {
  return (
    <CampaignGate>
      <DashboardScreen />
    </CampaignGate>
  );
}
