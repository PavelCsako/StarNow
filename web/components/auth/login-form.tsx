"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Building2, Clapperboard, Loader2, Smartphone, Users } from "lucide-react";
import { friendlyError, supabase, supabaseConfigured } from "@/lib/supabase";
import { parseCode } from "@/lib/access-code";
import { setDemoRole } from "@/lib/demo-role";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { homeFor, useAuth, type Role } from "./auth-provider";

// Intrarea, ca în prototip: întâi alegi cine ești, apoi completezi un singur lucru.
// Label-ul (adminii) intră cu email și parolă. Managerul și artistul intră doar cu codul primit de la label
// (sau scanând QR-ul: /login#cod=...). Codul spune și cine intră: INNA-… e artista, INNA-MGR-… e managerul ei.
// Fan page-urile n-au cont: aplică direct din telefon, pe /fan.
// Pentru juriu și vizitatori, fiecare rol are și „Intră în contul demo”, fără parolă (lib/demo-role.ts).

type Choice = "label" | "manager" | "artist" | "fan";

const CHOICES: {
  key: Choice;
  title: string;
  how: string;
  what: string;
  Icon: typeof Users;
  dot: string;
}[] = [
  { key: "label", title: "Label", how: "Email și parolă", what: "Global Records: toți artiștii și accesul", Icon: Building2, dot: "bg-role-label" },
  { key: "manager", title: "Manager", how: "Codul de manager", what: "Fan page-urile artiștilor tăi și kitul", Icon: Users, dot: "bg-role-manager" },
  { key: "artist", title: "Artist", how: "Doar codul de artist", what: "Piesa, filmările și clipurile", Icon: Clapperboard, dot: "bg-role-artist" },
  { key: "fan", title: "Fan page", how: "Fără cont", what: "Aplici din telefon și primești kitul", Icon: Smartphone, dot: "bg-role-fan" },
];

const CODE_EXAMPLE = { manager: "INNA-MGR-7K3P-Q9XM-2DFA", artist: "INNA-7K3P-Q9XM-2DFA" } as const;

/** Rolul ghicit din pagina pe care voiai s-o deschizi (?next=/manager → Manager). */
function choiceFromNext(next: string | null): Choice | null {
  if (!next) return null;
  if (next.startsWith("/label")) return "label";
  if (next.startsWith("/manager")) return "manager";
  if (next.startsWith("/artist")) return "artist";
  return null;
}

export function LoginForm() {
  const router = useRouter();
  const { session, profile, loading } = useAuth();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const firstField = useRef<HTMLInputElement | null>(null);
  const focusOnChoose = useRef(false);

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
    if (signInError) setError(/invalid login credentials/i.test(signInError.message) ? wrong : friendlyError(signInError.message));
  }

  function signInWithCode(value: string) {
    const credentials = parseCode(value);
    if (!credentials) {
      setError("Codul arată așa: NUME-XXXX-XXXX-XXXX");
      return;
    }
    void signIn(credentials, "Codul nu e corect sau label-ul a generat între timp altul");
  }

  // La deschidere: QR-ul de la label (/login#cod=...) completează codul și intră direct, apoi îl scoatem din adresă.
  // Fără cod, cardul se alege singur după pagina pe care voiai s-o deschizi (?next=).
  useEffect(() => {
    const match = window.location.hash.match(/cod=([^&]+)/);
    const timer = window.setTimeout(() => {
      if (match) {
        const value = decodeURIComponent(match[1]);
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        setChoice(/-MGR-/i.test(value) ? "manager" : "artist");
        setCode(value);
        signInWithCode(value);
        return;
      }
      const guess = choiceFromNext(new URLSearchParams(window.location.search).get("next"));
      if (guess) setChoice(guess);
    }, 0);
    return () => window.clearTimeout(timer);
    // o singură dată, la deschiderea paginii
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // După un click pe card, cursorul sare în câmpul de completat.
  useEffect(() => {
    if (!focusOnChoose.current) return;
    focusOnChoose.current = false;
    firstField.current?.focus();
  }, [choice]);

  function choose(next: Choice) {
    focusOnChoose.current = true;
    setChoice(next);
    setError(null);
  }

  /** Contul demo al rolului ales, fără parolă: mergi unde voiai (?next=, dacă e în zona rolului) sau la pagina rolului. */
  function enterDemo() {
    if (!choice || choice === "fan") return;
    const role: Role = choice === "label" ? "admin" : choice;
    setDemoRole(role);
    const next = new URLSearchParams(window.location.search).get("next");
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") && choiceFromNext(next) === choice ? next : null;
    router.push(safeNext ?? homeFor(role));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (choice === "label") void signIn({ email: email.trim(), password }, "Email sau parolă greșită");
    else signInWithCode(code);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="group" aria-label="Cum te conectezi">
        {CHOICES.map(({ key, title, how, what, Icon, dot }, index) => {
          const pressed = choice === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={pressed}
              onClick={() => choose(key)}
              style={{ animationDelay: `${index * 70}ms` }}
              className={cn(
                "sn-rise group grid content-start gap-2.5 rounded-3xl border p-5 text-left transition-[translate,background-color,border-color,color] duration-200 sm:min-h-52",
                "max-sm:grid-cols-[auto_minmax(0,1fr)] max-sm:items-center max-sm:gap-x-4",
                pressed
                  ? "border-foreground bg-foreground text-background"
                  : "border-line bg-card hover:-translate-y-1 hover:border-brand",
              )}
            >
              <span className="relative w-fit max-sm:row-span-3">
                <Icon className="size-9" strokeWidth={1.6} aria-hidden />
                <span className={cn("absolute -top-1 -right-1.5 size-2.5 rounded-full", dot)} aria-hidden />
              </span>
              <b className="font-display text-4xl leading-none font-normal uppercase sm:text-[2.6rem]">{title}</b>
              <span className="text-[15px] font-medium">{how}</span>
              <span className={cn("text-sm", pressed ? "opacity-75" : "text-muted-foreground")}>{what}</span>
            </button>
          );
        })}
      </div>

      {!supabaseConfigured && choice && choice !== "fan" && (
        <p className="rounded-2xl border border-line bg-card p-4 text-sm text-muted-foreground">
          Aplicația nu e conectată acum, deci nu se poate intra în cont. Încearcă din nou în câteva momente.
        </p>
      )}

      {choice === "fan" && (
        <div className="sn-glass flex flex-col gap-4 rounded-3xl border border-line p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-[15px]">
            Fan page-urile nu au nevoie de cont. Aplici o dată din telefon, accepți acordul și primești kitul oficial înaintea
            tuturor.
          </p>
          <Button asChild size="lg">
            <Link href="/fan">Deschide aplicația pentru fani</Link>
          </Button>
        </div>
      )}

      {choice && choice !== "fan" && supabaseConfigured && (
        <form onSubmit={onSubmit} className="sn-glass grid gap-4 rounded-3xl border border-line p-5">
          {choice === "label" ? (
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
              <div className="flex flex-col gap-2">
                <Label htmlFor="login-email">Email</Label>
                <Input
                  ref={firstField}
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nume@globalrecords.com"
                  className="h-11"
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
                  className="h-11"
                  required
                />
              </div>
              <Button type="submit" size="lg" disabled={busy}>
                {busy && <Loader2 data-icon="inline-start" className="animate-spin" />}
                Intră în cont
              </Button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <div className="flex flex-col gap-2">
                <Label htmlFor="login-code">{choice === "manager" ? "Codul de manager" : "Codul de artist"}</Label>
                <Input
                  ref={firstField}
                  id="login-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={CODE_EXAMPLE[choice]}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  className="h-11 font-mono text-base tracking-wider uppercase"
                  required
                />
              </div>
              <Button type="submit" size="lg" disabled={busy}>
                {busy && <Loader2 data-icon="inline-start" className="animate-spin" />}
                Intră
              </Button>
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            {choice === "label"
              ? "Contul de label îl fac adminii Global Records."
              : "Îl primești de la label, ca text sau ca cod QR. Dacă scanezi QR-ul, intri direct."}
          </p>
          {error && <p className="text-sm font-medium text-destructive">{error}</p>}
          <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Vrei doar să vezi aplicația? Intri cu datele demo, fără {choice === "label" ? "parolă" : "cod"}.
            </p>
            <Button type="button" variant="outline" size="lg" onClick={enterDemo}>
              Intră în contul demo
            </Button>
          </div>
          {session && !profile && !loading && (
            <p className="text-sm text-muted-foreground">Ești conectat, dar contul nu are încă acces în StarNow. Cere-i label-ului.</p>
          )}
        </form>
      )}
    </div>
  );
}
