"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { AUTH_REQUIRED, useAuth, type Role } from "@/components/auth/auth-provider";

// Cardurile de pe prima pagină, câte unul pe zonă, în culoarea zonei. Cu cont, zona ta e marcată „Zona ta”.
const SECTIONS: { href: string; title: string; text: string; role: Role | null; card: string; accent: string }[] = [
  {
    href: "/label",
    title: "Label",
    text: "Șefii: toți artiștii Global Records, dashboard pe fiecare artist și accesul (coduri pentru artiști și manageri).",
    role: "admin",
    card: "hover:border-role-label",
    accent: "text-role-label",
  },
  {
    href: "/manager",
    title: "Manager",
    text: "Fan page-urile artistului: aplicări, aprobări, drop-ul kitului și rezultatele.",
    role: "manager",
    card: "hover:border-role-manager",
    accent: "text-role-manager",
  },
  {
    href: "/artist",
    title: "Artist",
    text: "Videoclipurile: piesa, filmările, snippeturile, clipurile, calendarul și istoricul încărcărilor.",
    role: "artist",
    card: "hover:border-role-artist",
    accent: "text-role-artist",
  },
  {
    href: "/fan",
    title: "Fan page",
    text: "Pe telefon, fără cont: aplicare, drop-uri, încărcare, calendar, statistici.",
    role: null,
    card: "hover:border-fan",
    accent: "text-fan",
  },
];

export function HubSections() {
  const { profile } = useAuth();
  const mine = AUTH_REQUIRED ? profile?.role : undefined;
  return (
    <nav className="grid gap-4 sm:grid-cols-2">
      {SECTIONS.map((s) => (
        <Link
          key={s.href}
          href={s.href}
          className={cn(
            "flex flex-col gap-1 rounded-lg border border-line bg-card p-5 transition-colors",
            s.card,
            mine && s.role === mine && "border-foreground/40",
          )}
        >
          <span className="flex items-center justify-between gap-2">
            <span className={cn("font-heading text-xl font-semibold", s.accent)}>{s.title}</span>
            {mine && s.role === mine && <span className="text-xs text-muted-foreground">Zona ta</span>}
          </span>
          <span className="text-sm text-muted-foreground">{s.text}</span>
        </Link>
      ))}
    </nav>
  );
}
