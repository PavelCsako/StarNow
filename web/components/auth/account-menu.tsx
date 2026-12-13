"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { KeyRound, LogOut } from "lucide-react";
import { friendlyError, supabase } from "@/lib/supabase";
import { MIN_PASSWORD } from "@/lib/accounts";
import { isCodeAccount } from "@/lib/access-code";
import { DEMO_ROLE_NAME, exitDemoOnHome } from "@/lib/demo-role";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { AUTH_REQUIRED, useAuth } from "./auth-provider";

// Contul din antet: emailul, „Schimbă parola” și „Ieși”. Fără sesiune: „Intră în cont” (doar când contul e obligatoriu).
// În contul demo (fără parolă): „Cont demo de …”, care duce la prima pagină ca să alegi alt rol, și „Ieși din demo”.
export function AccountMenu() {
  const router = useRouter();
  const { session, profile, demoRole, signOut } = useAuth();
  const [open, setOpen] = useState(false);

  if (demoRole) {
    return (
      <div className="flex items-center gap-1">
        <Link
          href="/"
          title="Alege alt rol"
          className="rounded-full border border-line px-2.5 py-1 text-xs whitespace-nowrap text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
        >
          Cont demo<span className="max-sm:hidden"> de {DEMO_ROLE_NAME[demoRole]}</span>
        </Link>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Ieși din contul demo"
          title="Ieși din contul demo"
          onClick={() => {
            exitDemoOnHome();
            router.replace("/");
          }}
        >
          <LogOut />
        </Button>
      </div>
    );
  }

  if (!session) {
    return AUTH_REQUIRED ? (
      <Button asChild size="sm" variant="outline">
        <Link href="/login">Intră în cont</Link>
      </Button>
    ) : null;
  }

  const codeAccount = isCodeAccount(session.user.email);
  return (
    <div className="flex items-center gap-1">
      <span className="hidden max-w-48 truncate text-xs text-muted-foreground sm:inline" title={session.user.email}>
        {codeAccount
          ? `Cont de ${profile?.role === "manager" ? "manager" : "artist"} (cod de acces)`
          : session.user.email}
        {profile?.role === "admin" && " · label"}
      </span>
      {/* Artiștii și managerii intră cu codul primit de la label: un cod nou îl generează label-ul. */}
      {!codeAccount && (
        <Button size="icon-sm" variant="ghost" onClick={() => setOpen(true)} aria-label="Schimbă parola" title="Schimbă parola">
          <KeyRound />
        </Button>
      )}
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Ieși din cont"
        title="Ieși din cont"
        onClick={() => {
          void signOut().then(() => router.replace("/login"));
        }}
      >
        <LogOut />
      </Button>
      <PasswordDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}

function PasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    if (password.length < MIN_PASSWORD) {
      toast.error(`Parola are nevoie de cel puțin ${MIN_PASSWORD} caractere`);
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error("Nu am putut schimba parola", { description: friendlyError(error.message) });
      return;
    }
    toast.success("Parola e schimbată");
    setPassword("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Schimbă parola</DialogTitle>
            <DialogDescription>Parola nouă o știi doar tu. Minimum {MIN_PASSWORD} caractere.</DialogDescription>
          </DialogHeader>
          <Input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-label="Parola nouă"
          />
          <DialogFooter>
            <Button type="submit" disabled={busy}>
              Salvează parola
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
