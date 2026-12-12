"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCampaign } from "./campaign-context";

/** Alegerea campaniei din antet (/artist și /manager). Nu apare cât timp artistul nu are campanii. */
export function CampaignSelect() {
  const { campaigns, campaign, select } = useCampaign();
  if (campaigns.length === 0) return null;
  return (
    <Select value={campaign?.id ?? ""} onValueChange={select}>
      <SelectTrigger size="sm" className="max-w-56" aria-label="Campania">
        <SelectValue placeholder="Alege campania" />
      </SelectTrigger>
      <SelectContent position="popper" align="end">
        {campaigns.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {c.song_title}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
