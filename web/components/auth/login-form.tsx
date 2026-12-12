"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { parseCode } from "@/lib/access-code";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { homeFor, useAuth } from "./auth-provider";

// Artiștii și managerii intră cu codul de acces primit de la label (sau scanând QR-ul: /login#cod=...).
// Codul spune și cine intră: INNA-… e artista, INNA-MGR-… e managerul ei. Label-ul (adminii) intră cu email și parolă.
export function LoginForm() {
  const router = useRouter();
  const { session, profile, loading } = useAuth();
  const [mode, setMode] = useState<"code" | "email">("code");
  const [code, setCode] = useState("");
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

  async function signIn(credentials: { email: string; password: string }, wrong: string) {
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { error: signInError } = await supabase.auth.signInWithPassword(credentials);
    setBusy(false);
    if (signInError) setError(/invalid login credentials/i.test(signInError.message) ? wrong : signInError.message);
  }

  function signInWithCode(value: string) {
    const credentials = parseCode(value);
    if (!credentials) {
      setError("Codul arată așa: NUME-XXXX-XXXX-XXXX");
      return;
    }
    void signIn(credentials, "Codul nu e corect sau label-ul a generat între timp altul");
  }

  // QR-ul de la label deschide /login#cod=...: completăm codul și intrăm direct, apoi îl scoatem din adresă.
  useEffect(() => {
    const match = window.location.hash.match(/cod=([^&]+)/);
    if (!match) return;
    const value = decodeURIComponent(match[1]);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    const timer = window.setTimeout(() => {
      setCode(value);
      signInWithCode(value);
    }, 0);
    return () => window.clearTimeout(timer);
    // o singură dată, la deschiderea paginii
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (mode === "code") signInWithCode(code);
    else void signIn({ email: email.trim(), password }, "Email sau parolă greșită");
  }

  if (!supabaseConfigured) {
    return <p className="text-sm text-muted-foreground">Lipsesc cheile Supabase din web/.env.local.</p>;
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full flex-col gap-4">
      {mode === "code" ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="login-code">Codul de acces</Label>
          <Input
            id="login-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="INNA-7K3P-Q9XM-2DFA"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="h-11 font-mono text-base tracking-wider uppercase"
            required
          />
          <p className="text-xs text-muted-foreground">Îl primești de la label, ca text sau ca QR. Codul managerului conține „-MGR-”.</p>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <Label htmlFor="login-email">Email</Label>
            <Input id="login-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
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
        </>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {session && !profile && !loading && (
        <p className="text-sm text-muted-foreground">Ești conectat, dar contul nu are încă acces în StarNow. Cere-i label-ului.</p>
      )}
      <Button type="submit" size="lg" disabled={busy}>
        {busy && <Loader2 data-icon="inline-start" className="animate-spin" />}
        Intră în cont
      </Button>
      <button
        type="button"
        onClick={() => {
          setMode((m) => (m === "code" ? "email" : "code"));
          setError(null);
        }}
        className="w-fit text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        {mode === "code" ? "Ești de la label? Intră cu email și parolă" : "Ai un cod de acces? Intră cu el"}
      </button>
      <p className="text-xs text-muted-foreground">
        Ești fan page?{" "}
        <Link href="/fan" className="text-brand underline-offset-4 hover:underline">
          Aplică direct aici
        </Link>
        , fără cont.
      </p>
    </form>
  );
}
