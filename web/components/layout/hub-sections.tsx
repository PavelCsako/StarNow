"use client";

import Link from "next/link";
import { Building2, Clapperboard, Smartphone, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { AUTH_REQUIRED, useAuth, type Role } from "@/components/auth/auth-provider";

// Cardurile de pe prima pagină, câte unul pe zonă, în culoarea zonei. Cu cont, zona ta e marcată „Zona ta”.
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
    text: "Toți artiștii Global Records, un dashboard pe fiecare artist și codurile de acces pentru artiști și manageri.",
    role: "admin",
    dot: "bg-role-label",
    hover: "hover:border-role-label",
    Icon: Building2,
  },
  {
    href: "/manager",
    title: "Manager",
    text: "Fan page-urile artistului: aplicări, aprobări, kitul trimis și rezultatele.",
    role: "manager",
    dot: "bg-role-manager",
    hover: "hover:border-role-manager",
    Icon: Users,
  },
  {
    href: "/artist",
    title: "Artist",
    text: "Piesa și filmările: AI-ul face clipurile, calendarul de lansare și kitul pentru fani.",
    role: "artist",
    dot: "bg-role-artist",
    hover: "hover:border-role-artist",
    Icon: Clapperboard,
  },
  {
    href: "/fan",
    title: "Fan page",
    text: "Pe telefon, fără cont: aplici, primești kitul și trimiți linkurile postărilor.",
    role: null,
    dot: "bg-role-fan",
    hover: "hover:border-role-fan",
    Icon: Smartphone,
  },
];

/** `compact` = varianta de pe prima pagină: carduri mai mici, iar pe ecranele joase și pe telefon fără descriere. */
export function HubSections({ compact = false }: { compact?: boolean }) {
  const { profile } = useAuth();
  const mine = AUTH_REQUIRED ? profile?.role : undefined;
  return (
    <nav
      className={cn("grid w-full", compact ? "grid-cols-2 gap-2.5 text-left lg:grid-cols-4 lg:gap-3" : "gap-4 sm:grid-cols-2 lg:grid-cols-4")}
      aria-label="Zonele aplicației"
    >
      {SECTIONS.map(({ href, title, text, role, dot, hover, Icon }, index) => (
        <Link
          key={href}
          href={href}
          style={{ animationDelay: `${index * 70}ms` }}
          className={cn(
            "sn-rise group flex flex-col rounded-3xl border border-line bg-card backdrop-blur-sm transition-[translate,border-color] duration-200 hover:-translate-y-1",
            compact ? "gap-[clamp(0.35rem,1vh,0.75rem)] p-[clamp(0.75rem,1.8vh,1.25rem)]" : "gap-3 p-5",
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
          <span className={cn("font-display leading-none uppercase", compact ? "text-[clamp(1.5rem,3.6vh,2.4rem)]" : "text-4xl")}>
            {title}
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
