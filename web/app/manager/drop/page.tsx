import type { Metadata } from "next";
import { CampaignGate } from "@/components/campaign/campaign-gate";
import { DropSender } from "./_components/drop-sender";

export const metadata: Metadata = { title: "Drop" };

export default function DropPage() {
  return (
    // Aceeași coloană ca antetul zonei (max-w-5xl), ca titlul să stea aliniat cu „StarNow”, nu lipit de margine.
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:py-8">
      <CampaignGate roles={["admin", "manager"]}>
        <DropSender />
      </CampaignGate>
    </main>
  );
}
