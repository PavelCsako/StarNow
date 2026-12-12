import { SectionPlaceholder } from "@/components/section-placeholder";

export default function ManagerPage() {
  return (
    <SectionPlaceholder
      title="Fan page-uri"
      owner="Alex (branch alex/fan)"
      screens={[
        "4 · Taburi: Descoperite · În așteptare · Aprobate · Respinse",
        "Scorul de încredere și motivele (deja calculate în seed.sql)",
        "Avertismente: cont oficial, știri, inactivă, nouă, rețea gestionată, engagement suspect",
        "Butonul „Aprobă toți” pentru demo",
        "Link și QR de aplicare",
      ]}
      tables={["fan_pages", "drops", "drop_deliveries"]}
    />
  );
}
