import type { Metadata } from "next";
import { ComingNext } from "../_components/coming-next";

export const metadata: Metadata = { title: "Drop" };

export default function DropPage() {
  return (
    <ComingNext
      title="Trimite drop"
      items={[
        "Butonul „Trimite drop”: un rând în drops și câte un rând în drop_deliveries pentru fiecare pagină aprobată",
        "Altă combinație de scene din kit pentru fiecare pagină (drop_deliveries.files)",
        "Link-uri semnate care expiră după 48 de ore",
      ]}
    />
  );
}
