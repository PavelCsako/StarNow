import { SectionPlaceholder } from "@/components/section-placeholder";

export default function FanPage() {
  return (
    <SectionPlaceholder
      narrow
      title="Fan page"
      owner="Alex (branch alex/fan)"
      screens={[
        "6 · Aplicare: formular, criterii, acord, confirmarea vârstei (aici ajunge juriul din QR)",
        "7 · Drop-uri: primite instant prin Supabase Realtime, descărcare cu link semnat",
        "8 · Încarcă: clipul editat și linkul postării",
        "9 · Calendar: doar în ferestrele permise de artist",
        "10 · Statistici: rezultatele postărilor proprii",
        "Ghidul de postare (plan/algoritmi.md → Ce înseamnă pentru fan page-uri)",
      ]}
      tables={["fan_pages", "drops", "drop_deliveries", "uploads", "scheduled_posts", "stats"]}
    />
  );
}
