import { AuthGate } from "@/components/auth/auth-gate";
import { ManagerScreen } from "@/components/manager/manager-screen";
import { ManagerHeading } from "./_components/manager-heading";

// /manager: aprobarea aplicărilor și fan page-urile artistului gestionat. Logica stă în ManagerScreen (client).
export default function ManagerPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:py-8">
      <ManagerHeading />
      <AuthGate roles={["admin", "manager"]}>
        <ManagerScreen />
      </AuthGate>
    </main>
  );
}
