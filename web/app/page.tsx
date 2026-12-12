import Link from "next/link";
import { ConnectionCheck } from "@/components/connection-check";
import { AccountMenu } from "@/components/auth/account-menu";
import { HubSections } from "@/components/layout/hub-sections";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 pt-5">
        <Link href="/" className="font-display text-[26px] leading-none tracking-wide uppercase">
          StarNow
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <AccountMenu />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-12 px-5 pt-12 pb-16 sm:pt-20">
        <section className="flex flex-col gap-6">
          <p className="text-sm font-semibold text-brand">HACKSTAGE 2026 · Fans &amp; Audience</p>
          <h1 className="font-display text-[clamp(3.6rem,11vw,10rem)] leading-[0.88] uppercase">
            O zi de filmare.
            <br />
            O lansare întreagă.
          </h1>
          <p className="max-w-2xl text-lg text-muted-foreground">
            StarNow face din filmările artistului clipuri gata de postat, iar materialul nefolosit ajunge, ca kit oficial, la
            fan page-urile lui. Tot ce postează artistul și fanii se vede într-un singur dashboard.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/login" className={buttonVariants({ size: "lg" })}>
              Intră în cont
            </Link>
            <Link href="/fan" className={buttonVariants({ size: "lg", variant: "outline" })}>
              Sunt fan page
            </Link>
          </div>
        </section>

        <HubSections />

        <ConnectionCheck />
      </main>

      <footer className="mx-auto w-full max-w-6xl px-5 pb-6 text-xs text-muted-foreground">
        Demo HACKSTAGE 2026. Piesele INNA sunt reale; conturile, fan page-urile și cifrele sunt fictive. Interfață făcută cu
        ajutorul AI.
      </footer>
    </div>
  );
}
