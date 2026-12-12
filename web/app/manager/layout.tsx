import type { Metadata } from "next";
import { ManagerShell } from "./_components/manager-shell";

export const metadata: Metadata = {
  title: { template: "%s · StarNow Manager", default: "StarNow Manager" },
};

// Zona managerului: fan page-uri, drop și rezultate pentru UN artist. Antetul nu e fix (ecranul fan page-urilor are bara lui fixă jos).
export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  return <ManagerShell>{children}</ManagerShell>;
}
