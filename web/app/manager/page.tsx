import { ApplyQr } from "@/components/manager/apply-qr";

// /manager: ecranul 4. Deocamdată are doar QR-ul de aplicare; taburile și aprobările urmează la punctul 2.
export default function ManagerPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col items-center gap-6 px-4 py-10">
      <h1 className="font-heading text-3xl font-semibold">Fan page-uri</h1>
      <ApplyQr />
    </main>
  );
}
