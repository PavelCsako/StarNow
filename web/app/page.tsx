import { ConnectionCheck } from "@/components/connection-check";
import { AccountMenu } from "@/components/auth/account-menu";
import { HubSections } from "@/components/layout/hub-sections";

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

      <HubSections />
    </main>
  );
}
