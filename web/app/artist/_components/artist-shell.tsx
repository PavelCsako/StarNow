"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AccountMenu } from "@/components/auth/account-menu";
import { CampaignProvider, useCampaign } from "@/components/campaign/campaign-context";

const NAV = [
  { href: "/artist", label: "Campania" },
  { href: "/artist/campanie", label: "1 · Piesa și filmările" },
  { href: "/artist/snippeturi", label: "2 · Snippeturi" },
  { href: "/artist/clipuri", label: "Clipuri" },
  { href: "/artist/calendar", label: "3 · Calendar" },
  { href: "/artist/drop", label: "Drop" },
  { href: "/manager/rezultate", label: "Rezultate" }, // aceleași rezultate ca la manager
] as const;

export function ArtistShell({ children }: { children: React.ReactNode }) {
  return (
    <CampaignProvider>
      <div className="flex min-h-full flex-col">
        <Header />
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:py-8">{children}</main>
      </div>
    </CampaignProvider>
  );
}

function Header() {
  const pathname = usePathname();
  const { artist, campaigns, campaign, select } = useCampaign();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-background/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-3">
        <Link href="/" className="font-heading text-lg font-semibold">
          Star<span className="text-brand">Now</span>
        </Link>
        <span className="text-sm text-muted-foreground">
          Artist{artist ? ` · ${artist.name}` : ""}
        </span>
        <div className="ml-auto flex items-center gap-2">
          {campaigns.length > 0 && (
            <Select value={campaign?.id ?? ""} onValueChange={select}>
              <SelectTrigger size="sm" className="max-w-56" aria-label="Campania">
                <SelectValue placeholder="Alege campania" />
              </SelectTrigger>
              <SelectContent position="popper" align="end">
                {campaigns.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.song_title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button asChild size="sm" variant="outline">
            <Link href="/artist/campanie/noua">
              <Plus data-icon="inline-start" />
              Campanie nouă
            </Link>
          </Button>
          <AccountMenu />
        </div>
      </div>
      <nav className="mx-auto flex w-full max-w-5xl gap-1 overflow-x-auto px-4 pt-2" aria-label="Pașii campaniei">
        {NAV.map((item) => {
          const active = item.href === "/artist" ? pathname === "/artist" : pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "shrink-0 border-b-2 px-3 pb-2 pt-1 text-sm transition-colors",
                active
                  ? "border-brand text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
