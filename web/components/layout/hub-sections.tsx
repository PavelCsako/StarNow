"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Building2, Clapperboard, Smartphone, Users } from "lucide-react";
import { setDemoRole, takeDemoExit } from "@/lib/demo-role";
import { cn } from "@/lib/utils";
import { AUTH_REQUIRED, useAuth, type Role } from "@/components/auth/auth-provider";

// Cardurile de pe prima pagină, câte unul pe zonă, în culoarea zonei. Cu cont, zona ta e marcată „Zona ta”.
// Fără un cont real, fiecare card e „Intră ca …”: deschide direct, fără parolă, contul demo al rolului (lib/demo-role.ts).
const SECTIONS: {
  href: string;
  title: string;
  text: string;
  role: Role | null;
  dot: string;
  hover: string;
  Icon: typeof Users;
}[] = [
  {
    href: "/label",
    title: "Label",
    text: "Toți artiștii, dashboard-uri și coduri de acces.",
    role: "admin",
    dot: "bg-role-label",
    hover: "hover:border-role-label",
    Icon: Building2,
  },
  {
    href: "/manager",
    title: "Manager",
    text: "Fan page-uri: aplicări, aprobări și rezultate.",
    role: "manager",
    dot: "bg-role-manager",
    hover: "hover:border-role-manager",
    Icon: Users,
  },
  {
    href: "/artist",
    title: "Artist",
    text: "Piesa și filmările devin clipuri și calendar.",
    role: "artist",
    dot: "bg-role-artist",
    hover: "hover:border-role-artist",
    Icon: Clapperboard,
  },
  {
    href: "/fan",
    title: "Fan page",
    text: "Pe telefon, fără cont: aplici și postezi.",
    role: null,
    dot: "bg-role-fan",
    hover: "hover:border-role-fan",
    Icon: Smartphone,
  },
];

/** `compact` = varianta de pe prima pagină: carduri mai mici, iar pe ecranele joase și pe telefon fără descriere. */
export function HubSections({ compact = false }: { compact?: boolean }) {
  const { session, profile } = useAuth();
  const mine = AUTH_REQUIRED ? profile?.role : undefined;
  const demoEntry = AUTH_REQUIRED && !session;

  // Venit aici prin „Ieși din contul demo”: abia acum se șterge rolul (lib/demo-role.ts → exitDemoOnHome).
  useEffect(() => {
    if (takeDemoExit()) setDemoRole(null);
  }, []);

  return (
    <nav
      className={cn("grid w-full", compact ? "grid-cols-2 gap-2.5 text-left lg:grid-cols-4 lg:gap-3" : "gap-4 sm:grid-cols-2 lg:grid-cols-4")}
      aria-label="Zonele aplicației"
    >
      {SECTIONS.map(({ href, title, text, role, dot, hover, Icon }, index) => (
        <Link
          key={href}
          href={href}
          onClick={() => {
            if (demoEntry && role) setDemoRole(role);
          }}
          style={{ animationDelay: `${index * 70}ms` }}
          className={cn(
            "sn-rise group flex flex-col rounded-3xl border border-line bg-card backdrop-blur-sm transition-[translate,border-color] duration-200 hover:-translate-y-1",
            compact ? "gap-[clamp(0.35rem,1vh,0.75rem)] p-[clamp(0.75rem,1.8vh,1.25rem)] max-sm:backdrop-blur-none" : "gap-3 p-5",
            hover,
            mine && role === mine && "border-foreground/50",
          )}
        >
          <span className="flex items-center justify-between gap-2">
            <span className="relative w-fit">
              <Icon className={compact ? "size-[clamp(1.3rem,3vh,1.9rem)]" : "size-8"} strokeWidth={1.6} aria-hidden />
              <span className={cn("absolute -top-1 -right-1.5 size-2.5 rounded-full", dot)} aria-hidden />
            </span>
            {mine && role === mine && <span className="text-xs text-muted-foreground">Zona ta</span>}
          </span>
          <span className="flex flex-col gap-1">
            {demoEntry && <span className="text-xs leading-none font-medium text-muted-foreground">Intră ca</span>}
            <span className={cn("font-display leading-none uppercase", compact ? "text-[clamp(1.5rem,3.6vh,2.4rem)]" : "text-4xl")}>
              {title}
            </span>
          </span>
          <span
            className={cn(
              "text-sm text-muted-foreground",
              compact && "line-clamp-2 max-sm:hidden [@media(max-height:760px)]:hidden",
            )}
          >
            {text}
          </span>
        </Link>
      ))}
    </nav>
  );
}
