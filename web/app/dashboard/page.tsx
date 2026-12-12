import { SectionPlaceholder } from "@/components/section-placeholder";

export default function DashboardPage() {
  return (
    <SectionPlaceholder
      title="Dashboard"
      owner="Alex (branch alex/fan)"
      screens={[
        "5 · KPI-uri: reach oficial vs. fan page-uri, statistici pe postare, fan page-uri active",
        "Folosiri ale sunetului oficial, cel mai bun snippet, % din filmări folosit",
        "Ore economisite, valoarea echivalentă a promovării, programat vs. publicat",
        "Top clipuri ale fanilor (pentru repostare)",
        "Script care inserează date fictive live în timpul demo-ului (Recharts pentru grafice)",
      ]}
      tables={["stats", "clips", "scenes", "fan_pages", "scheduled_posts"]}
    />
  );
}
