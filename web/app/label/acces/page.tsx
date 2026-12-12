import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { AccessManager } from "@/components/label/access-manager";

export const metadata: Metadata = { title: "Acces" };

// /label/acces: label-ul dă coduri de acces artiștilor (videoclipurile) și își împarte artiștii între manageri (fan page-urile).
export default function LabelAccessPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6 sm:py-8">
      <div>
        <h1 className="font-heading">Acces</h1>
        <p className="text-muted-foreground">
          Label-ul dă acces: trage un artist pe „Cont de artist” și primești un cod, pe care i-l trimiți pe privat sau i-l arăți ca QR. Mai jos,
          managerii Global Records: trage un artist pe cardul unui manager ca să treacă la el.
        </p>
      </div>
      <AuthGate roles={["admin"]}>
        <AccessManager />
      </AuthGate>
    </main>
  );
}
