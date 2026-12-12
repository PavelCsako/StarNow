import type { Metadata } from "next";
import { ManagerNav } from "./_components/manager-nav";

export const metadata: Metadata = {
  title: { template: "%s · StarNow Manager", default: "StarNow Manager" },
};

// Zona managerului: tab-ul „Fan page-uri” (ecranul 4) și tab-ul „Rezultate” (ecranul 5, fostul dashboard).
// Antetul (Vlad) nu e fix, ca să nu se suprapună cu bara fixă din ecranul fan page-urilor.
export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <ManagerNav />
      {children}
    </div>
  );
}
