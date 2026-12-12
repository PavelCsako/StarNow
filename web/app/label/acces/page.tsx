import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { AccessManager } from "@/components/label/access-manager";

export const metadata: Metadata = { title: "Acces" };

// /label/acces: label-ul dă coduri de acces artiștilor (videoclipurile) și managerilor (fan page-urile).
export default function LabelAccessPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6 sm:py-8">
      <div>
        <h1 className="font-heading text-4xl font-semibold">Acces</h1>
        <p className="text-muted-foreground">
          Label-ul dă acces: trage un artist pe „Cont de artist” sau pe „Cont de manager” și primești un cod, pe care i-l trimiți pe privat sau
          i-l arăți ca QR.
        </p>
      </div>
      <AuthGate roles={["admin"]}>
        <AccessManager />
      </AuthGate>
    </main>
  );
}
