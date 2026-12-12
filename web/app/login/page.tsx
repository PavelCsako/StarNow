import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Intră în cont · StarNow" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-12">
      <header className="flex flex-col gap-1">
        <Link href="/" className="font-heading text-2xl font-semibold">
          Star<span className="text-brand">Now</span>
        </Link>
        <p className="text-sm text-muted-foreground">Artiști și manageri: conectează-te cu emailul și parola primite.</p>
      </header>
      <LoginForm />
    </main>
  );
}
