import Link from "next/link";
import { ConnectionCheck } from "@/components/connection-check";
import { AccountMenu } from "@/components/auth/account-menu";

const SECTIONS = [
  { href: "/artist", title: "Artist", text: "Campanie nouă, snippeturi, clipuri, calendar, „Trimite drop”", owner: "Vlad" },
  { href: "/manager", title: "Manager", text: "Fan page-urile (Descoperite · În așteptare · Aprobate · Respinse) și rezultatele campaniei", owner: "Alex" },
  { href: "/fan", title: "Fan page", text: "Aplicare, drop-uri, încarcă, calendar, statistici (pe telefon)", owner: "Alex" },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-12">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-brand">HACKSTAGE 2026 · Fans &amp; Audience</p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-4xl font-semibold">StarNow</h1>
          <AccountMenu />
        </div>
        <p className="text-muted-foreground">O zi de filmare. O lansare întreagă.</p>
      </header>

      <ConnectionCheck />

      <nav className="grid gap-4 sm:grid-cols-2">
        {SECTIONS.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="flex flex-col gap-1 rounded-lg border border-line bg-card p-5 transition-colors hover:border-brand"
          >
            <span className="font-heading text-xl font-semibold">{s.title}</span>
            <span className="text-sm text-muted-foreground">{s.text}</span>
            <span className="mt-2 text-xs text-muted-foreground">Construiește: {s.owner}</span>
          </Link>
        ))}
      </nav>
    </main>
  );
}
