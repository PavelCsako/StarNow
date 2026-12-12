import type { Metadata } from "next";
import { ComingNext } from "../_components/coming-next";

export const metadata: Metadata = { title: "Calendar" };

export default function CalendarPage() {
  return (
    <ComingNext
      title="Calendarul comun"
      items={[
        "Postările oficiale și ale fan page-urilor într-un singur calendar (FullCalendar)",
        "Drag and drop pe zile, filtre pe cont și pe status",
        "Ferestrele în care au voie să posteze fan page-urile",
      ]}
    />
  );
}
