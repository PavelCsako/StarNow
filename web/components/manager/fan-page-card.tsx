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
  artistName: string | null; // numele artistului, din baza de date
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

  const stats: [string, string][] = [
    ["Urmăritori", fmt(page.followers)],
    ["Postări / 30 de zile", String(page.posts_last_30d)],
    ["Engagement", pct(page.engagement_rate, 1)],
    [`Despre ${artistName ?? "artist"}`, pct(page.posts_about_artist_pct)],
    ["Sunet oficial", `${page.official_sound_uses}×`],
    ["Vechime", ageMonths(page.first_post_at, now)],
  ];

  return (
    <article
      className={`rounded-xl border bg-card p-4 transition-all duration-500 ${
        fresh
          ? "animate-in fade-in slide-in-from-top-4 border-brand bg-brand/15 ring-2 ring-brand"
          : "border-line"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-heading text-xl font-semibold">@{page.handle}</h3>
          <Badge variant="outline">{LABELS.platform[page.platform]}</Badge>
          <span className="text-xs text-muted-foreground">{SOURCE_LABELS[page.source]}</span>
          {fresh && <Badge className="bg-brand text-black">Nou</Badge>}
          {recommended && status !== "approved" && status !== "rejected" && (
            <Badge variant="outline" className="border-brand text-brand">
              Recomandată
            </Badge>
          )}
        </div>
        {page.flags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {page.flags.map((f) => (
              <Badge key={f} variant="outline" className={warnings.includes(f) ? "border-destructive text-destructive" : ""}>
                {FLAG_LABELS[f] ?? f}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {warnings.length > 0 && (
        <p role="alert" className="mt-3 rounded-lg border border-destructive/60 bg-destructive/10 p-2 text-sm text-destructive">
          ⚠️ Atenție: {warnings.map((w) => FLAG_LABELS[w]).join(" · ")}. Verifică înainte să aprobi.
        </p>
      )}

      {/* Statisticile (stânga) și butoanele (dreapta) stau pe același rând pe ecran lat. */}
      <div className="mt-3 grid gap-4 md:grid-cols-[1fr_auto] md:items-start">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            {page.trust_score === null ? (
              <span className="text-sm text-muted-foreground">Scor de încredere: încă necalculat (aplicare directă)</span>
            ) : (
              <>
                <span className="w-28 shrink-0 text-sm text-muted-foreground">Încredere</span>
                <Progress
                  value={page.trust_score}
                  aria-label="Scor de încredere"
                  className={`h-2.5 ${page.trust_score < 40 ? "[&>div]:bg-destructive" : "[&>div]:bg-brand"}`}
                />
                <span className="w-10 shrink-0 text-right font-semibold">{page.trust_score}</span>
              </>
            )}
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
            {stats.map(([label, value]) => (
              <div key={label} className="flex flex-col">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>

          {page.reasons.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
              {page.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
        </div>

        {!page.is_official && (
          <div className="flex gap-2 md:w-44 md:flex-col">
            {status === "discovered" && (
              <Button size="lg" disabled={busy} onClick={onInvite} className="h-12 flex-1 bg-brand text-base font-semibold text-black hover:bg-brand/90">
                Invită
              </Button>
            )}
            {(status === "pending" || status === "rejected") && (
              <Button size="lg" disabled={busy} onClick={onApprove} className="h-12 flex-1 bg-brand text-base font-semibold text-black hover:bg-brand/90">
                Aprobă
              </Button>
            )}
            {status !== "rejected" && (
              <Button size="lg" variant="outline" disabled={busy} onClick={onReject} className="h-12 flex-1 text-base">
                Respinge
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
