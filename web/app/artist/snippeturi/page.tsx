import type { Metadata } from "next";
import { CampaignGate } from "@/components/campaign/campaign-gate";
import { SnippetEditor } from "../_components/snippet-editor";

export const metadata: Metadata = { title: "Snippeturi" };

export default function SnippetsPage() {
  return (
    <CampaignGate>
      <SnippetEditor />
    </CampaignGate>
  );
}
