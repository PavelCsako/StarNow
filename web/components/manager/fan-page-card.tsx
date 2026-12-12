"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { LABELS, type FanPage } from "@/lib/types";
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

// Un fan page, cu statisticile lângă butoane, ca artistul sau managerul să decidă pe baza lor.
export function FanPageCard({ page, now, artistName, fresh, busy, onApprove, onReject, onInvite }: Props) {
  const warnings = page.flags.filter((f) => (BLOCKING_FLAGS as readonly string[]).includes(f));
  const recommended = isRecommended(page);
  const status = page.status;
  const rejected = status === "rejected";
  // Motivul respingerii e linia din `reasons` care începe cu „Respinsă:”; celelalte linii rămân în lista de jos.
  const rejection = rejected ? page.reasons.filter((r) => r.startsWith("Respinsă:")) : [];
  const otherReasons = page.reasons.filter((r) => !rejection.includes(r));

  // Cifrele cheie (urmăritori, încredere) sunt afișate mare, separat.
  const stats: [string, string][] = [
    ["Postări / 30 de zile", String(page.posts_last_30d)],
    ["Engagement", pct(page.engagement_rate, 1)],
    [`Despre ${artistName}`, pct(page.posts_about_artist_pct)],
    ["Sunet oficial", `${page.official_sound_uses}×`],
    ["Vechime", ageMonths(page.first_post_at, now)],
  ];

  return (
    <article
      className={`rounded-[20px] border bg-card p-5 transition-all duration-500 ${
        fresh
          ? "animate-in fade-in slide-in-from-top-4 border-brand bg-brand/15 ring-2 ring-brand"
          : "border-line"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-heading text-3xl font-semibold break-all">@{page.handle}</h3>
          <Badge variant="outline" className="h-7 text-sm">{LABELS.platform[page.platform]}</Badge>
          <span className="text-base">{SOURCE_LABELS[page.source]}</span>
          {fresh && <Badge className="h-7 bg-brand text-sm text-black">Nou</Badge>}
          {recommended && status !== "approved" && status !== "rejected" && (
            <Badge variant="outline" className="h-7 border-brand text-sm text-brand">
              Recomandată
            </Badge>
          )}
        </div>
        {page.flags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {page.flags.map((f) => (
              <Badge key={f} variant="outline" className={`h-7 text-sm ${warnings.includes(f) ? "border-destructive text-destructive" : ""}`}>
                {FLAG_LABELS[f] ?? f}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {rejected && (
        <div className="mt-3 rounded-xl border-2 border-destructive/60 bg-destructive/10 p-3">
          <p className="text-lg font-semibold text-destructive">De ce a fost respinsă</p>
          {rejection.length > 0 ? (
            rejection.map((r) => (
              <p key={r} className="text-base first-letter:uppercase">
                {r.slice("Respinsă:".length).trim()}
              </p>
            ))
          ) : (
            <p className="text-base">Respinsă manual, fără un motiv notat.</p>
          )}
        </div>
      )}

      {!rejected && warnings.length > 0 && (
        <p role="alert" className="mt-3 rounded-xl border border-destructive/60 bg-destructive/10 p-3 text-base text-destructive">
          ⚠️ Atenție: {warnings.map((w) => FLAG_LABELS[w]).join(" · ")}. Verifică înainte să aprobi.
        </p>
      )}

      {/* Statisticile (stânga) și butoanele (dreapta) stau pe același rând pe ecran lat. */}
      <div className="mt-3 grid gap-4 md:grid-cols-[1fr_auto] md:items-start">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
            <p className="flex items-baseline gap-2">
              <span className="text-4xl font-bold tabular-nums">{fmt(page.followers)}</span>
              <span className="text-base">urmăritori</span>
            </p>
            {page.trust_score === null ? (
              <p className="text-base">Scor de încredere: încă necalculat (aplicare directă)</p>
            ) : (
              <div className="flex min-w-56 flex-1 items-center gap-3">
                <span className="text-4xl font-bold tabular-nums">{page.trust_score}</span>
                <span className="text-base">încredere din 100</span>
                <Progress
                  value={page.trust_score}
                  aria-label="Scor de încredere"
                  className={`h-3 flex-1 ${page.trust_score < 40 ? "[&>div]:bg-destructive" : "[&>div]:bg-brand"}`}
                />
              </div>
            )}
          </div>

          <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-base sm:grid-cols-2">
            {stats.map(([label, value]) => (
              <div key={label} className="flex flex-wrap gap-x-1.5">
                <dt>{label}:</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>

          {otherReasons.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5 text-base">
              {otherReasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
        </div>

        {!page.is_official && (
          <div className="flex gap-2 md:w-44 md:flex-col">
            {status === "discovered" && (
              <Button size="lg" disabled={busy} onClick={onInvite} className="h-12 flex-1 md:flex-none bg-brand text-base font-semibold text-black hover:bg-brand/90">
                Invită
              </Button>
            )}
            {(status === "pending" || status === "rejected") && (
              <Button size="lg" disabled={busy} onClick={onApprove} className="h-12 flex-1 md:flex-none bg-brand text-base font-semibold text-black hover:bg-brand/90">
                Aprobă
              </Button>
            )}
            {status !== "rejected" && (
              <Button size="lg" variant="outline" disabled={busy} onClick={onReject} className="h-12 flex-1 md:flex-none text-base">
                Respinge
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
