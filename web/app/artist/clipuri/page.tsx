import type { Metadata } from "next";
import { ComingNext } from "../_components/coming-next";

export const metadata: Metadata = { title: "Clipuri" };

export default function ClipsPage() {
  return (
    <ComingNext
      title="Clipurile"
      items={[
        "Lista clipurilor din tabela clips, cu preview 9:16 (varianta cu piesă și cea fără)",
        "Aprobare, alt snippet, altă scenă, descărcare",
        "Caption, hashtag-uri, hook-uri și scorul de potențial",
      ]}
    />
  );
}
