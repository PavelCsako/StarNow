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

export function HubSections() {
  const { profile } = useAuth();
  const mine = AUTH_REQUIRED ? profile?.role : undefined;
  return (
    <nav className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Zonele aplicației">
      {SECTIONS.map(({ href, title, text, role, dot, hover, Icon }, index) => (
        <Link
          key={href}
          href={href}
          style={{ animationDelay: `${index * 70}ms` }}
          className={cn(
            "sn-rise group flex flex-col gap-3 rounded-3xl border border-line bg-card p-5 backdrop-blur-sm transition-[translate,border-color] duration-200 hover:-translate-y-1",
            hover,
            mine && role === mine && "border-foreground/50",
          )}
        >
          <span className="flex items-center justify-between gap-2">
            <span className="relative w-fit">
              <Icon className="size-8" strokeWidth={1.6} aria-hidden />
              <span className={cn("absolute -top-1 -right-1.5 size-2.5 rounded-full", dot)} aria-hidden />
            </span>
            {mine && role === mine && <span className="text-xs text-muted-foreground">Zona ta</span>}
          </span>
          <span className="font-display text-4xl leading-none uppercase">{title}</span>
          <span className="text-sm text-muted-foreground">{text}</span>
        </Link>
      ))}
    </nav>
  );
}
