import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { Portfolio } from "@/components/label/portfolio";

export const metadata: Metadata = { title: "Portofoliu" };

// /label: cifrele roster-ului, grila artiștilor și dashboard-ul fiecăruia (/label#slug). Datele se citesc în client.
export default function LabelPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:py-8">
      <AuthGate roles={["admin"]}>
        <Portfolio />
      </AuthGate>
    </main>
  );
}
