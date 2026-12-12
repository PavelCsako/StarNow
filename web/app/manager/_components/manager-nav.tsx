"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { AccountMenu } from "@/components/auth/account-menu";

const TABS = [
  { href: "/manager", label: "Fan page-uri" },
  { href: "/manager/artisti", label: "Artiști" },
  { href: "/manager/rezultate", label: "Rezultate" },
] as const;

export function ManagerNav() {
  const pathname = usePathname();
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-3">
        <Link href="/" className="font-heading text-lg font-semibold">
          Star<span className="text-brand">Now</span>
        </Link>
        <span className="text-sm text-muted-foreground">Manager</span>
        <Link href="/artist" className="ml-auto text-sm text-muted-foreground hover:text-foreground">
          Aplicația artistului →
        </Link>
        <AccountMenu />
      </div>
      <nav className="mx-auto flex w-full max-w-5xl gap-1 overflow-x-auto px-4 pt-2" aria-label="Secțiunile managerului">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "shrink-0 border-b-2 px-3 pb-2 pt-1 text-sm transition-colors",
                active ? "border-brand text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
