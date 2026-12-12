import { AuthGate } from "@/components/auth/auth-gate";
import { ManagerScreen } from "@/components/manager/manager-screen";

// /manager: ecranul 4, vederea artistului („Fan page-urile mele”). Toată logica stă în componenta client ManagerScreen.
export default function ManagerPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-6">
      <h1 className="font-heading text-4xl font-semibold">Fan page-urile mele</h1>
      {/* Cu NEXT_PUBLIC_AUTH_REQUIRED=true, doar adminii (managerii) văd ecranul (Vlad) */}
      <AuthGate roles={["admin"]}>
        <ManagerScreen />
      </AuthGate>
    </main>
  );
}
