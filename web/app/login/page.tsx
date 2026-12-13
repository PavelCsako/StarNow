import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = { title: "Intră în cont · StarNow" };

export default function LoginPage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 pt-5">
        <Link href="/" className="font-display text-[26px] leading-none tracking-wide uppercase">
          StarNow
        </Link>
        <ThemeToggle />
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-8 px-5 py-12">
        <div className="flex flex-col gap-3">
          <h1 className="font-display text-[clamp(3.5rem,9vw,8rem)] leading-[0.92] uppercase">Intră în StarNow</h1>
          <p className="text-lg text-muted-foreground">Alege cum te conectezi. Pentru demo nu ai nevoie de parolă.</p>
        </div>
        <LoginForm />
      </main>
      <footer className="mx-auto w-full max-w-6xl px-5 pb-6 text-xs text-muted-foreground">
        Demo HACKSTAGE 2026. Piesele INNA sunt reale; conturile, fan page-urile și cifrele sunt fictive. Interfață făcută cu
        ajutorul AI.
      </footer>
    </div>
  );
}
