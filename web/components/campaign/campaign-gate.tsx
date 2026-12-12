"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { supabaseConfigured } from "@/lib/supabase";
import { AuthGate } from "@/components/auth/auth-gate";
import type { Role } from "@/components/auth/auth-provider";
import { useCampaign } from "./campaign-context";

// Mesajele comune ale paginilor cu o campanie (/artist, /manager): lipsesc cheile, eroare de conexiune,
// încă se încarcă, nicio campanie. Stă în fiecare pagină, nu în layout: layout-ul trebuie să randeze mereu
// {children}, ca Next.js să poată valida navigarea instant (node_modules/next/dist/docs/messages/instant-unrendered-segment.md).
// `roles`: cine are voie pe pagină. Implicit zona artistului (label-ul vede tot).
export function CampaignGate({
  children,
  allowEmpty = false,
  roles = ["admin", "artist"],
}: {
  children: React.ReactNode;
  allowEmpty?: boolean;
  roles?: Role[];
}) {
  return (
    <AuthGate roles={roles}>
      <CampaignGateInner allowEmpty={allowEmpty} canCreate={roles.includes("artist")}>
        {children}
      </CampaignGateInner>
    </AuthGate>
  );
}

function CampaignGateInner({
  children,
  allowEmpty,
  canCreate,
}: {
  children: React.ReactNode;
  allowEmpty: boolean;
  canCreate: boolean;
}) {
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
    if (!canCreate) return <Notice>Artistul nu are încă nicio campanie. O creează din spațiul lui de artist.</Notice>;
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
