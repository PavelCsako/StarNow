import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { ArtistsManager } from "./_components/artists-manager";

export const metadata: Metadata = { title: "Artiști" };

export default function ArtistsPage() {
  return (
    <AuthGate roles={["admin"]}>
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-6">
        <h1 className="font-heading text-4xl font-semibold">Artiști</h1>
        <ArtistsManager />
      </main>
    </AuthGate>
  );
}
