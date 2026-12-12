"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { AccountMenu } from "@/components/auth/account-menu";

// Antetul comun al celor trei zone. Fiecare zonă are culoarea ei (globals.css → --role-*), ca să se vadă
// imediat unde ești: Label (auriu, șefii), Manager (albastru, fan page-uri), Artist (verde, videoclipuri).
// Clasele Tailwind sunt scrise întregi (nu compuse din bucăți), ca Tailwind să le găsească la build.

export type SectionKind = "label" | "manager" | "artist";
export type SectionTab = { href: string; label: string; exact?: boolean };

export const SECTION_STYLE = {
  label: {
    name: "Label",
    text: "text-role-label",
    stripe: "bg-role-label",
    pill: "border-role-label/50 bg-role-label/10 text-role-label",
    tab: "border-role-label",
    ring: "ring-role-label/60",
  },
  manager: {
    name: "Manager",
    text: "text-role-manager",
    stripe: "bg-role-manager",
    pill: "border-role-manager/50 bg-role-manager/10 text-role-manager",
    tab: "border-role-manager",
    ring: "ring-role-manager/60",
  },
  artist: {
    name: "Artist",
    text: "text-role-artist",
    stripe: "bg-role-artist",
    pill: "border-role-artist/50 bg-role-artist/10 text-role-artist",
    tab: "border-role-artist",
    ring: "ring-role-artist/60",
  },
} as const satisfies Record<SectionKind, Record<string, string>>;

export function SectionHeader({
  kind,
  title,
  tabs,
  actions,
  sticky = false,
  maxWidth = "max-w-5xl",
}: {
  kind: SectionKind;
  /** Ce se vede lângă eticheta zonei: de obicei artistul în lucru (<ArtistBadge />). */
  title?: React.ReactNode;
  tabs: readonly SectionTab[];
  /** Butoanele din dreapta (alegerea campaniei etc.), înainte de meniul contului. */
  actions?: React.ReactNode;
  sticky?: boolean;
  /** Lățimea conținutului, aceeași ca a paginilor din zonă. */
  maxWidth?: string;
}) {
  const pathname = usePathname();
  const style = SECTION_STYLE[kind];
  return (
    <header className={cn("border-b border-line bg-background/90 backdrop-blur", sticky && "sticky top-0 z-30")}>
      <div className={cn("h-1 w-full", style.stripe)} aria-hidden />
      <div className={cn("mx-auto flex w-full flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3", maxWidth)}>
        <Link href="/" className="font-heading text-lg font-semibold">
          Star<span className="text-brand">Now</span>
        </Link>
        <span className={cn("rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wider uppercase", style.pill)}>
          {style.name}
        </span>
        {title && <div className="flex min-w-0 items-center text-sm text-muted-foreground">{title}</div>}
        <div className="ml-auto flex items-center gap-2">
          {actions}
          <AccountMenu />
        </div>
      </div>
      <nav className={cn("mx-auto flex w-full gap-1 overflow-x-auto px-4 pt-2", maxWidth)} aria-label={`Secțiunile zonei ${style.name}`}>
        {tabs.map((tab) => {
          const active = tab.exact ? pathname === tab.href : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "shrink-0 border-b-2 px-3 pt-1 pb-2 text-sm transition-colors",
                active ? cn(style.tab, "text-foreground") : "border-transparent text-muted-foreground hover:text-foreground",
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

/** Poza (cerc) și numele artistului în lucru, pentru antet. Fără poză: inițialele. */
export function ArtistBadge({
  name,
  imageUrl,
  kind,
  note,
}: {
  name: string;
  imageUrl?: string | null;
  kind: SectionKind;
  /** Text mic după nume, de ex. „ales de label”. */
  note?: string;
}) {
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span
        className={cn("grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-[10px] font-semibold ring-2", SECTION_STYLE[kind].ring)}
      >
        {imageUrl ? (
          // Poza vine de pe globalrecords.com (o afișăm, nu o copiem): <img> simplu, fără optimizarea next/image.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" className="size-full object-cover" />
        ) : (
          initials
        )}
      </span>
      <span className="truncate font-medium text-foreground">{name}</span>
      {note && <span className="hidden truncate text-xs text-muted-foreground sm:inline">· {note}</span>}
    </span>
  );
}
