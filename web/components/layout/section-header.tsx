"use client";

import Link from "next/link";
import { StarLogo } from "@/components/layout/star-logo";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { artistImage, fallbackToOriginal } from "@/lib/artist-image";
import { AccountMenu } from "@/components/auth/account-menu";
import { ThemeToggle } from "@/components/theme-toggle";

// Antetul comun al zonelor, în stilul prototipului (docs/prototip.html): sticlă peste luminile din fundal,
// eticheta zonei, taburi-pastilă cu un indicator care alunecă la tabul activ, butonul de temă și contul.
// Fiecare zonă are culoarea ei (globals.css → --role-*): Label (auriu), Manager (albastru), Artist (verde), Fan page (violet).
// Clasele Tailwind sunt scrise întregi (nu compuse din bucăți), ca Tailwind să le găsească la build.

export type SectionKind = "label" | "manager" | "artist" | "fan";
export type SectionTab = { href: string; label: string; exact?: boolean; icon?: React.ComponentType<{ className?: string }> };

export const SECTION_STYLE = {
  label: {
    name: "Label",
    text: "text-role-label",
    stripe: "bg-role-label",
    pill: "border-role-label/50 bg-role-label/10 text-role-label",
    tab: "border-role-label",
    ring: "ring-role-label/60",
    dot: "bg-role-label",
    fill: "bg-role-label text-role-label-ink",
    ink: "text-role-label-ink",
  },
  manager: {
    name: "Manager",
    text: "text-role-manager",
    stripe: "bg-role-manager",
    pill: "border-role-manager/50 bg-role-manager/10 text-role-manager",
    tab: "border-role-manager",
    ring: "ring-role-manager/60",
    dot: "bg-role-manager",
    fill: "bg-role-manager text-role-manager-ink",
    ink: "text-role-manager-ink",
  },
  artist: {
    name: "Artist",
    text: "text-role-artist",
    stripe: "bg-role-artist",
    pill: "border-role-artist/50 bg-role-artist/10 text-role-artist",
    tab: "border-role-artist",
    ring: "ring-role-artist/60",
    dot: "bg-role-artist",
    fill: "bg-role-artist text-role-artist-ink",
    ink: "text-role-artist-ink",
  },
  fan: {
    name: "Fan page",
    text: "text-role-fan",
    stripe: "bg-role-fan",
    pill: "border-role-fan/50 bg-role-fan/10 text-role-fan",
    tab: "border-role-fan",
    ring: "ring-role-fan/60",
    dot: "bg-role-fan",
    fill: "bg-role-fan text-role-fan-ink",
    ink: "text-role-fan-ink",
  },
} as const satisfies Record<SectionKind, Record<string, string>>;

function isActive(tab: SectionTab, pathname: string): boolean {
  return tab.exact ? pathname === tab.href : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
}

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
  /** Butoanele din dreapta (alegerea campaniei etc.), înainte de temă și de meniul contului. */
  actions?: React.ReactNode;
  sticky?: boolean;
  /** Lățimea conținutului, aceeași ca a paginilor din zonă. */
  maxWidth?: string;
}) {
  const style = SECTION_STYLE[kind];
  return (
    <header className={cn("sn-glass z-30 border-b border-line", sticky && "sticky top-0")}>
      <div className={cn("mx-auto flex w-full flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3", maxWidth)}>
        <Link href="/" className="flex items-center gap-2 font-display text-[26px] leading-none tracking-wide uppercase">
          <StarLogo className="size-7" />
          StarNow
        </Link>
        <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs font-semibold", style.text)}>
          <span className={cn("size-2 rounded-full", style.dot)} aria-hidden />
          {style.name}
        </span>
        {title && <div className="flex min-w-0 items-center text-sm text-muted-foreground">{title}</div>}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {actions}
          <ThemeToggle />
          <AccountMenu />
        </div>
      </div>
      <TabNav kind={kind} tabs={tabs} />
    </header>
  );
}

/** Taburile zonei: pastile, cu un indicator colorat care alunecă la tabul activ. Pe telefon se derulează lateral. */
function TabNav({ kind, tabs }: { kind: SectionKind; tabs: readonly SectionTab[] }) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement | null>(null);
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);
  const style = SECTION_STYLE[kind];

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = () => {
      const active = nav.querySelector<HTMLElement>('a[aria-current="page"]');
      if (!active) {
        setBox(null);
        return;
      }
      setBox({ left: active.offsetLeft, width: active.offsetWidth });
      // Pe telefon, tabul activ trebuie să se vadă în bara derulabilă.
      const start = active.offsetLeft;
      const end = start + active.offsetWidth;
      if (start < nav.scrollLeft || end > nav.scrollLeft + nav.clientWidth) {
        nav.scrollTo({ left: Math.max(0, start - 16) });
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    nav.querySelectorAll("a").forEach((link) => observer.observe(link));
    void document.fonts.ready.then(measure);
    return () => observer.disconnect();
  }, [pathname, tabs]);

  return (
    // Centrat când încape; pe ecrane înguste bara ocupă toată lățimea și se derulează lateral, de la început.
    <nav
      ref={navRef}
      className="relative mx-auto flex w-fit max-w-full gap-1 overflow-x-auto px-4 py-2.5 [scrollbar-width:none]"
      aria-label={`Secțiunile zonei ${style.name}`}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-2.5 bottom-2.5 rounded-full transition-[left,width,opacity] duration-300 ease-[cubic-bezier(.2,.8,.2,1)]",
          style.dot,
          box ? "opacity-100" : "opacity-0",
        )}
        style={box ? { left: box.left, width: box.width } : { left: 0, width: 0 }}
      />
      {tabs.map((tab) => {
        const active = isActive(tab, pathname);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative z-10 inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors",
              active ? (box ? style.ink : style.fill) : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.icon && <tab.icon className="size-4" aria-hidden />}
            {tab.label}
          </Link>
        );
      })}
    </nav>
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
          // Poza vine din roster-ul Global Records (o afișăm, nu o copiem): <img> simplu, fără optimizarea next/image.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={artistImage(imageUrl, 96)} onError={fallbackToOriginal(imageUrl)} alt="" className="size-full object-cover" />
        ) : (
          initials
        )}
      </span>
      <span className="truncate font-medium text-foreground">{name}</span>
      {note && <span className="hidden truncate text-xs text-muted-foreground sm:inline">· {note}</span>}
    </span>
  );
}
