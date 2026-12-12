import { SectionPlaceholder } from "@/components/section-placeholder";

export default function ArtistPage() {
  return (
    <SectionPlaceholder
      title="Artist"
      owner="Vlad (branch vlad/artist)"
      screens={[
        "1 · Campanie nouă: piesă, versuri, data lansării, filmări (upload direct în Supabase Storage)",
        "2 · Snippeturi: refren, hook, vers, drop marcate pe forma de undă (wavesurfer.js + Regions)",
        "3 · Calendarul comun: postări oficiale și ale fanilor (FullCalendar), aprobarea clipurilor",
        "Butonul „Trimite drop” (rând în drops + drop_deliveries)",
      ]}
      tables={["campaigns", "snippets", "jobs", "scenes", "clips", "posting_windows", "scheduled_posts", "drops"]}
    />
  );
}
