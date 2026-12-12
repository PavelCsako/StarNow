"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { AUTH_REQUIRED, homeFor, useAuth, type Role } from "./auth-provider";

// Protecția unei pagini: fără cont trimite la /login, iar cu rolul greșit arată un mesaj.
// Stă în pagini, nu în layout-uri: layout-ul trebuie să randeze mereu {children} (Next.js 16, instant navigation).
export function AuthGate({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { session, profile, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const mustLogin = AUTH_REQUIRED && !loading && !session;

  useEffect(() => {
    if (mustLogin) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [mustLogin, pathname, router]);

  if (!AUTH_REQUIRED) return <>{children}</>;
  if (loading || mustLogin) return <GateNotice>Se verifică contul…</GateNotice>;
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
