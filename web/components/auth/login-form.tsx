"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { homeFor, useAuth } from "./auth-provider";

// Conectarea cu emailul și parola primite de la manager (adminul le creează din Manager → Artiști).
export function LoginForm() {
  const router = useRouter();
  const { session, profile, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Conectat: mergi unde voiai (?next=) sau la pagina rolului.
  useEffect(() => {
    if (loading || !session || !profile) return;
    const next = new URLSearchParams(window.location.search).get("next");
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
    router.replace(safeNext ?? homeFor(profile.role));
  }, [loading, session, profile, router]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (signInError) {
      setError(/invalid login credentials/i.test(signInError.message) ? "Email sau parolă greșită" : signInError.message);
    }
  }

  if (!supabaseConfigured) {
    return <p className="text-sm text-muted-foreground">Lipsesc cheile Supabase din web/.env.local.</p>;
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="login-email">Email</Label>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="login-password">Parola</Label>
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {session && !profile && !loading && (
        <p className="text-sm text-muted-foreground">Ești conectat, dar contul nu are încă acces în StarNow. Cere-i managerului.</p>
      )}
      <Button type="submit" size="lg" disabled={busy}>
        {busy && <Loader2 data-icon="inline-start" className="animate-spin" />}
        Intră în cont
      </Button>
      <p className="text-xs text-muted-foreground">
        Contul îl primești de la manager. Ești fan page?{" "}
        <Link href="/fan" className="text-brand underline-offset-4 hover:underline">
          Aplică direct aici
        </Link>
        , fără cont.
      </p>
    </form>
  );
}
