"use client";

import { Building2, KeyRound } from "lucide-react";
import { SectionHeader } from "@/components/layout/section-header";

// Antetul zonei Label (auriu): Portofoliu și Acces.
const TABS = [
  { href: "/label", label: "Portofoliu", exact: true, icon: Building2 },
  { href: "/label/acces", label: "Acces", icon: KeyRound },
] as const;

export function LabelShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <SectionHeader kind="label" title={<span className="font-medium text-foreground">Global Records</span>} tabs={TABS} maxWidth="max-w-6xl" />
      {children}
    </div>
  );
}
