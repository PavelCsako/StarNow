import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { DashboardScreen } from "@/components/dashboard/dashboard-screen";

export const metadata: Metadata = { title: "Rezultate" };

// Ecranul 5 (fostul /dashboard, care trimite acum aici): dashboard-ul lui Alex, ca tab în manager.
// Îl văd label-ul și managerii (cu NEXT_PUBLIC_AUTH_REQUIRED=true).
export default function ResultsPage() {
  return (
    <AuthGate roles={["admin", "manager"]}>
      <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-4 px-6 py-6">
        <DashboardScreen />
      </main>
    </AuthGate>
  );
}
