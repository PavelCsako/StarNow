import { DashboardScreen } from "@/components/dashboard/dashboard-screen";

// /dashboard: ecranul 5. Toată logica (citire, Realtime, calcule) stă în componenta client DashboardScreen.
export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-4 px-6 py-6">
      <DashboardScreen />
    </main>
  );
}
