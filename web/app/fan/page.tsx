import { FanApp } from "@/components/fan/fan-app";

// /fan: aplicația de pe telefon. Toată logica (aplicare, așteptare, drop-uri) stă în componenta client FanApp.
export default function FanPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-8">
      <h1 className="font-heading text-3xl font-semibold text-center">
        Star<span className="text-brand">Now</span>
      </h1>
      <FanApp />
    </main>
  );
}
