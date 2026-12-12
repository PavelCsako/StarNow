"use client";

import { AlertTriangle, Check, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LABELS, type FanPage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BLOCKING_FLAGS, isRecommended } from "./recommend";

const FLAG_LABELS: Record<string, string> = {
  official: "Oficial",
  news: "Știri",
  inactive: "Inactivă",
  new: "Nouă",
  managed_network: "Rețea gestionată",
  low_engagement: "Engagement mic",
  below_threshold: "Sub prag",
};
const SOURCE_LABELS = { application: "Aplicare directă", invitation: "Invitație", discovery: "Descoperită" } as const;
const PLATFORM_SHORT = { tiktok: "TT", instagram: "IG", facebook: "FB", youtube: "YT" } as const;

const fmt = (n: number) => n.toLocaleString("ro-RO");
const pct = (v: number | null, digits = 0) => (v === null ? "–" : `${(v * 100).toFixed(digits)}%`);

// Vechimea paginii în luni, din data primei postări.
function ageMonths(firstPostAt: string | null, now: number) {
  if (!firstPostAt) return "–";
  const months = Math.floor((now - new Date(firstPostAt).getTime()) / (30.44 * 24 * 3600 * 1000));
  return months < 1 ? "sub o lună" : `${months} luni`;
}

type Props = {
  page: FanPage;
  now: number;
  artistName: string; // numele artistului, din baza de date
  fresh: boolean; // aplicare nouă: evidențiată câteva secunde
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
  onInvite: () => void;
};

/** Scorul de încredere ca un inel: verde de la 75, auriu de la 40, roșu sub. */
function ScoreRing({ score }: { score: number | null }) {
  const r = 30;
  const circ = 2 * Math.PI * r;
  const value = score ?? 0;
  const color = score === null ? "var(--line)" : value >= 75 ? "#3cb371" : value >= 40 ? "#e8b04b" : "var(--destructive)";
  return (
    <div className="relative grid size-20 shrink-0 place-items-center" title="Scorul de încredere: cât de reală și activă e pagina">
      <svg viewBox="0 0 72 72" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="36" cy="36" r={r} fill="none" stroke="var(--line)" strokeWidth="6" />
        {score !== null && (
          <circle
            cx="36"
            cy="36"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${(value / 100) * circ} ${circ}`}
          />
        )}
      </svg>
      <span className="flex flex-col items-center leading-none">
        <span className="font-display text-[26px]">{score ?? "?"}</span>
        <span className="mt-0.5 text-[10px] text-muted-foreground">încredere</span>
      </span>
    </div>
  );
}

// Un fan page: cine e (contul, platforma, de unde a venit), cât de credibil e (inelul cu scorul), cifrele lui
// în plăcuțe, motivele ca etichete, iar deciziile în dreapta. Artistul sau managerul decide pe baza lor.
export function FanPageCard({ page, now, artistName, fresh, busy, onApprove, onReject, onInvite }: Props) {
  const warnings = page.flags.filter((f) => (BLOCKING_FLAGS as readonly string[]).includes(f));
  const otherFlags = page.flags.filter((f) => !warnings.includes(f));
  const recommended = isRecommended(page);
  const status = page.status;

  const stats: [string, string][] = [
    ["urmăritori", fmt(page.followers)],
    ["postări în 30 de zile", String(page.posts_last_30d)],
    ["engagement", pct(page.engagement_rate, 1)],
    [`despre ${artistName}`, pct(page.posts_about_artist_pct)],
    ["cu sunetul oficial", `${page.official_sound_uses}×`],
    ["vechime", ageMonths(page.first_post_at, now)],
  ];

  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-[24px] border p-5 transition-all duration-500 sm:p-6",
        "[background:linear-gradient(135deg,color-mix(in_oklab,var(--role-manager)_12%,transparent),transparent_45%),var(--card)]",
        fresh ? "animate-in fade-in slide-in-from-top-4 border-brand ring-2 ring-brand" : "border-line",
      )}
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          {/* Cine e */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <ScoreRing score={page.trust_score} />
            <div className="flex min-w-0 flex-col gap-1">
              <h3 className="truncate text-2xl font-semibold tracking-tight">@{page.handle}</h3>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-foreground px-1.5 py-0.5 text-[11px] font-bold text-background">
                  {PLATFORM_SHORT[page.platform]}
                </span>
                {LABELS.platform[page.platform]}
                <span aria-hidden>·</span>
                {SOURCE_LABELS[page.source]}
                {fresh && <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-semibold text-black">Nou</span>}
                {recommended && status !== "approved" && status !== "rejected" && (
                  <span className="rounded-full border border-brand px-2 py-0.5 text-xs font-medium text-brand">Recomandată</span>
                )}
              </p>
            </div>
          </div>

          {/* Cifrele */}
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
            {stats.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-0.5 rounded-2xl bg-muted/50 px-3 py-2.5">
                <dt className="order-last text-xs leading-tight text-muted-foreground">{label}</dt>
                <dd className="text-lg leading-tight font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          {/* Motivele și semnalele */}
          {(page.reasons.length > 0 || page.flags.length > 0) && (
            <ul className="flex flex-wrap gap-1.5" aria-label="De ce are scorul ăsta">
              {warnings.map((w) => (
                <li
                  key={w}
                  className="inline-flex items-center gap-1 rounded-full border border-destructive/50 bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive"
                >
                  <AlertTriangle className="size-3.5" aria-hidden />
                  {FLAG_LABELS[w] ?? w}
                </li>
              ))}
              {otherFlags.map((f) => (
                <li key={f} className="rounded-full border border-line px-2.5 py-1 text-xs font-medium">
                  {FLAG_LABELS[f] ?? f}
                </li>
              ))}
              {page.reasons.map((r) => (
                <li key={r} className="rounded-full bg-muted/60 px-2.5 py-1 text-xs text-muted-foreground">
                  {r.replace(/^⚠️\s*/, "")}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Decizia */}
        {!page.is_official ? (
          <div className="flex gap-2 lg:w-44 lg:flex-col">
            {status === "discovered" && (
              <Button size="lg" disabled={busy} onClick={onInvite} className="h-12 flex-1 text-base font-semibold lg:flex-none">
                <Send data-icon="inline-start" /> Invită
              </Button>
            )}
            {(status === "pending" || status === "rejected") && (
              <Button size="lg" disabled={busy} onClick={onApprove} className="h-12 flex-1 text-base font-semibold lg:flex-none">
                <Check data-icon="inline-start" /> Aprobă
              </Button>
            )}
            {status !== "rejected" && (
              <Button size="lg" variant="outline" disabled={busy} onClick={onReject} className="h-12 flex-1 text-base lg:flex-none">
                <X data-icon="inline-start" /> Respinge
              </Button>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground lg:w-44">Contul oficial al artistului: nu intră în program.</p>
        )}
      </div>
    </article>
  );
}
