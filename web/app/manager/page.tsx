import { AuthGate } from "@/components/auth/auth-gate";
import { ManagerScreen } from "@/components/manager/manager-screen";
import { ManagerHeading } from "./_components/manager-heading";

// /manager: aprobarea aplicărilor și fan page-urile artistului gestionat. Logica stă în ManagerScreen (client).
export default function ManagerPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-6">
      <ManagerHeading />
      <AuthGate roles={["admin", "manager"]}>
        <ManagerScreen />
      </AuthGate>
    </main>
  );
}
