"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { supabaseConfigured } from "@/lib/supabase";
import { AuthGate } from "@/components/auth/auth-gate";
import { useCampaign } from "./campaign-context";

// Mesajele comune ale paginilor din /artist: lipsesc cheile, eroare de conexiune, încă se încarcă, nicio campanie.
// Stă în fiecare pagină, nu în layout: layout-ul trebuie să randeze mereu {children}, ca Next.js să poată
// valida navigarea instant (node_modules/next/dist/docs/messages/instant-unrendered-segment.md).
export function CampaignGate({ children, allowEmpty = false }: { children: React.ReactNode; allowEmpty?: boolean }) {
  return (
    <AuthGate roles={["admin", "artist"]}>
      <CampaignGateInner allowEmpty={allowEmpty}>{children}</CampaignGateInner>
    </AuthGate>
  );
}

function CampaignGateInner({ children, allowEmpty }: { children: React.ReactNode; allowEmpty: boolean }) {
  const { loading, error, campaign } = useCampaign();

  if (!supabaseConfigured) {
    return (
      <Notice>
        Lipsesc cheile Supabase. Copiază <code>web/.env.example</code> în <code>web/.env.local</code> și completează-l.
      </Notice>
    );
  }
  if (error) {
    return <Notice tone="error">Nu mă pot conecta la Supabase: {error}</Notice>;
  }
  if (loading) {
    return <p className="text-sm text-muted-foreground">Se încarcă campania…</p>;
  }
  if (!campaign && !allowEmpty) {
    return (
      <Notice>
        Nu există încă nicio campanie.{" "}
        <Link href="/artist/campanie/noua" className="text-brand underline-offset-4 hover:underline">
          Creează prima campanie
        </Link>
        .
      </Notice>
    );
  }
  return <>{children}</>;
}

export function Notice({ children, tone = "info" }: { children: React.ReactNode; tone?: "info" | "error" }) {
  return (
    <p
      className={cn(
        "rounded-xl border bg-card p-4 text-sm",
        tone === "error" ? "border-destructive/50 text-destructive" : "border-line text-muted-foreground",
      )}
    >
      {children}
    </p>
  );
}
