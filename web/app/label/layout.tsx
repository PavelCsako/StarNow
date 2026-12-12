import type { Metadata } from "next";
import { LabelShell } from "@/components/label/label-shell";

export const metadata: Metadata = {
  title: { template: "%s · StarNow Label", default: "StarNow Label" },
};

// Zona label-ului (adminii): portofoliul Global Records și accesul. Protecția (AuthGate) stă în pagini.
export default function LabelLayout({ children }: { children: React.ReactNode }) {
  return <LabelShell>{children}</LabelShell>;
}
