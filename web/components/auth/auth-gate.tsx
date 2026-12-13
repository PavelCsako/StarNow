"use client";

import Link from "next/link";
import { useEffect } from "react";
import { demoRoleFor, setDemoRole } from "@/lib/demo-role";
import { AUTH_REQUIRED, homeFor, useAuth, type Role } from "./auth-provider";

// Protecția unei pagini. Fără un cont real, vizitatorul intră direct, fără parolă, în contul demo al paginii
// (lib/demo-role.ts): /label → label, /manager → manager, /artist → artist. Cu un cont real și rolul greșit arată un mesaj.
// Stă în pagini, nu în layout-uri: layout-ul trebuie să randeze mereu {children} (Next.js 16, instant navigation).
export function AuthGate({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { session, profile, loading, demoRole } = useAuth();
  const pageRole = demoRoleFor(roles);
  // Fără cont real: contul demo al paginii, dacă rolul demo ales înainte n-are voie aici (sau n-a fost ales niciunul).
  const openDemo = AUTH_REQUIRED && !loading && !session && !(demoRole && roles.includes(demoRole));

  useEffect(() => {
    if (openDemo) setDemoRole(pageRole);
  }, [openDemo, pageRole]);

  if (!AUTH_REQUIRED) return <>{children}</>;
  if (loading) return <GateNotice>Se verifică contul…</GateNotice>;
  if (openDemo) return <GateNotice>Se deschide contul demo…</GateNotice>;
  if (!profile) {
    return <GateNotice>Contul nu are încă un profil în StarNow. Cere-i label-ului să-ți dea acces.</GateNotice>;
  }
  if (!roles.includes(profile.role)) {
    return (
      <GateNotice>
        Contul tău nu are acces aici.{" "}
        <Link href={homeFor(profile.role)} className="text-brand underline-offset-4 hover:underline">
          Mergi la pagina ta
        </Link>
        .
      </GateNotice>
    );
  }
  return <>{children}</>;
}

function GateNotice({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6">
      <p className="rounded-[20px] border border-line bg-card p-4 text-sm text-muted-foreground">{children}</p>
    </div>
  );
}
