"use client";

import { useId, useState } from "react";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { LABELS, PLATFORMS, type FanPage, type Platform } from "@/lib/types";
import { BLOCKING_FLAGS, isRecommended } from "./recommend";

// Căutarea și filtrele de deasupra listei de fan page-uri. Filtrele se aplică în toate cele patru taburi
// (și numerele din taburi arată câte pagini trec de filtre).

export type SortKey = "default" | "followers" | "score" | "engagement" | "newest";
export type SourceFilter = "all" | "application" | "invitation" | "discovery";

export type Filters = {
  query: string;
  platforms: Platform[];
  minFollowers: number;
  minScore: number;
  minEngagement: number;
  source: SourceFilter;
  recommendedOnly: boolean;
  noWarnings: boolean;
  sort: SortKey;
};

export const EMPTY_FILTERS: Filters = {
  query: "",
  platforms: [],
  minFollowers: 0,
  minScore: 0,
  minEngagement: 0,
  source: "all",
  recommendedOnly: false,
  noWarnings: false,
  sort: "default",
};

const FOLLOWER_STEPS = [0, 1_000, 10_000, 50_000, 100_000];
const SCORE_STEPS = [0, 40, 60, 80];
const ENGAGEMENT_STEPS = [0, 0.02, 0.05, 0.1]; // engagement_rate e fracție: 0,05 = 5%
const SOURCES: { value: SourceFilter; label: string }[] = [
  { value: "all", label: "Orice sursă" },
  { value: "application", label: "Au aplicat (QR)" },
  { value: "invitation", label: "Invitate" },
  { value: "discovery", label: "Găsite de noi" },
];
const SORTS: { value: SortKey; label: string }[] = [
  { value: "default", label: "Ordinea tabului" },
  { value: "followers", label: "Cei mai mulți urmăritori" },
  { value: "score", label: "Scorul cel mai mare" },
  { value: "engagement", label: "Engagement cel mai mare" },
  { value: "newest", label: "Cele mai noi" },
];

const compact = new Intl.NumberFormat("ro-RO", { notation: "compact", maximumFractionDigits: 1 });
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Căutarea liberă: textul se caută în handle și platformă („insta”, „tiktok”). Un termen cu cifre și comparator
 * filtrează după urmăritori: „>10k”, „<5000”, „>=1.5m”; o cifră goală („25.210”, „40k”) caută urmăritori în jurul ei (±10%).
 */
function matchesQuery(page: FanPage, query: string): boolean {
  const terms = fold(query).split(/\s+/).filter(Boolean);
  return terms.every((term) => {
    const numeric = /^(>=|<=|>|<)?(\d+(?:[.,]\d+)?)(k|m)?$/.exec(term.replace(/^@/, ""));
    if (numeric) {
      const [, op, raw, unit] = numeric;
      // „25.210” sau „25,210” fără unitate = mii scrise cu separator; „1.5k” = zecimală.
      let value = unit ? Number(raw.replace(",", ".")) : Number(raw.replace(/[.,]/g, ""));
      if (unit === "k") value *= 1_000;
      if (unit === "m") value *= 1_000_000;
      const f = page.followers;
      if (op === ">") return f > value;
      if (op === ">=") return f >= value;
      if (op === "<") return f < value;
      if (op === "<=") return f <= value;
      // Fără comparator: urmăritori apropiați SAU cifrele apar în handle (inna20, inna.fan4).
      return Math.abs(f - value) <= value * 0.1 || fold(page.handle).includes(term);
    }
    return fold(page.handle).includes(term.replace(/^@/, "")) || fold(LABELS.platform[page.platform]).includes(term);
  });
}

export function applyFilters(pages: FanPage[], filters: Filters): FanPage[] {
  return pages.filter((p) => {
    if (filters.query && !matchesQuery(p, filters.query)) return false;
    if (filters.platforms.length && !filters.platforms.includes(p.platform)) return false;
    if (p.followers < filters.minFollowers) return false;
    if (filters.minScore && (p.trust_score ?? -1) < filters.minScore) return false;
    if (filters.minEngagement && (p.engagement_rate ?? -1) < filters.minEngagement) return false;
    if (filters.source !== "all" && p.source !== filters.source) return false;
    if (filters.recommendedOnly && !isRecommended(p)) return false;
    if (filters.noWarnings && BLOCKING_FLAGS.some((f) => p.flags.includes(f))) return false;
    return true;
  });
}

/** Sortarea aleasă de manager; „default” lasă ordinea tabului (sortFor din manager-screen). */
export function sortPages(list: FanPage[], sort: SortKey): FanPage[] {
  if (sort === "default") return list;
  const copy = [...list];
  const by = {
    followers: (p: FanPage) => p.followers,
    score: (p: FanPage) => p.trust_score ?? -1,
    engagement: (p: FanPage) => p.engagement_rate ?? -1,
    newest: (p: FanPage) => Date.parse(p.created_at),
  }[sort];
  return copy.sort((a, b) => by(b) - by(a));
}

/** Câte filtre (în afară de sortare) sunt active: pentru butonul „Resetează”. */
export function activeCount(f: Filters): number {
  return (
    Number(Boolean(f.query.trim())) +
    Number(f.platforms.length > 0) +
    Number(f.minFollowers > 0) +
    Number(f.minScore > 0) +
    Number(f.minEngagement > 0) +
    Number(f.source !== "all") +
    Number(f.recommendedOnly) +
    Number(f.noWarnings)
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "h-10 rounded-full border px-3.5 text-sm transition-colors",
        on ? "border-role-manager bg-role-manager/15 text-foreground" : "border-line text-muted-foreground hover:border-foreground/40 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function StepSelect({
  label,
  value,
  steps,
  format,
  onChange,
}: {
  label: string;
  value: number;
  steps: number[];
  format: (n: number) => string;
  onChange: (n: number) => void;
}) {
  return (
    <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger className={cn(value > 0 && "border-role-manager bg-role-manager/15")} aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {steps.map((s) => (
          <SelectItem key={s} value={String(s)}>
            {s === 0 ? `${label}: oricât` : `${label}: ${format(s)}`}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function FanPageFilters({
  filters,
  onChange,
  shown,
  total,
}: {
  filters: Filters;
  onChange: (next: Filters) => void;
  /** Câte pagini trec de filtre în tabul curent, din câte are tabul. */
  shown: number;
  total: number;
}) {
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => onChange({ ...filters, [key]: value });
  const active = activeCount(filters);
  // Pliat: doar căutarea, sortarea, platformele și „Doar recomandate”. Desfăcut: și pragurile, sursa, avertismentele.
  const [open, setOpen] = useState(false);
  const moreId = useId();
  const hiddenActive =
    Number(filters.minFollowers > 0) +
    Number(filters.minScore > 0) +
    Number(filters.minEngagement > 0) +
    Number(filters.source !== "all") +
    Number(filters.noWarnings);
  const togglePlatform = (p: Platform) =>
    set("platforms", filters.platforms.includes(p) ? filters.platforms.filter((x) => x !== p) : [...filters.platforms, p]);

  return (
    <section aria-label="Caută și filtrează fan page-urile" className="flex flex-col gap-3 rounded-[20px] border border-line bg-card p-3 sm:p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Caută</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={filters.query}
            onChange={(e) => set("query", e.target.value)}
            placeholder="Caută: inna.fan, tiktok, >10k, 25.210"
            className="h-10 rounded-full pl-10"
          />
        </label>
        <Select value={filters.sort} onValueChange={(v) => set("sort", v as SortKey)}>
          <SelectTrigger className="w-full sm:w-60" aria-label="Sortează">
            <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORTS.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={moreId}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border px-4 text-sm transition-colors",
            open || hiddenActive > 0 ? "border-role-manager bg-role-manager/15 text-foreground" : "border-line text-muted-foreground hover:text-foreground",
          )}
        >
          {open ? "Mai puține filtre" : "Mai multe filtre"}
          {hiddenActive > 0 && (
            <span className="grid size-5 place-items-center rounded-full bg-role-manager text-xs font-semibold text-role-manager-ink">{hiddenActive}</span>
          )}
          <ChevronDown className={cn("size-4 transition-transform duration-200", open && "rotate-180")} aria-hidden />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {PLATFORMS.map((p) => (
          <Chip key={p} on={filters.platforms.includes(p)} onClick={() => togglePlatform(p)}>
            {LABELS.platform[p]}
          </Chip>
        ))}
        <Chip on={filters.recommendedOnly} onClick={() => set("recommendedOnly", !filters.recommendedOnly)}>
          Doar recomandate
        </Chip>
      </div>

      <div id={moreId} hidden={!open} className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <StepSelect label="Urmăritori" value={filters.minFollowers} steps={FOLLOWER_STEPS} format={(n) => `${compact.format(n)}+`} onChange={(n) => set("minFollowers", n)} />
        <StepSelect label="Scor" value={filters.minScore} steps={SCORE_STEPS} format={(n) => `${n}+`} onChange={(n) => set("minScore", n)} />
        <StepSelect label="Engagement" value={filters.minEngagement} steps={ENGAGEMENT_STEPS} format={(n) => `${Math.round(n * 100)}%+`} onChange={(n) => set("minEngagement", n)} />
        <Select value={filters.source} onValueChange={(v) => set("source", v as SourceFilter)}>
          <SelectTrigger className={cn(filters.source !== "all" && "border-role-manager bg-role-manager/15")} aria-label="Sursa">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SOURCES.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Chip on={filters.noWarnings} onClick={() => set("noWarnings", !filters.noWarnings)}>
          Fără avertismente
        </Chip>
      </div>

      {(active > 0 || filters.sort !== "default") && (
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span aria-live="polite">
            {shown} din {total} în tabul ăsta
          </span>
          <button
            type="button"
            onClick={() => onChange(EMPTY_FILTERS)}
            className="inline-flex h-10 items-center gap-1 rounded-full px-3 text-foreground hover:bg-muted"
          >
            <X className="size-4" aria-hidden />
            Resetează{active > 0 ? ` (${active})` : ""}
          </button>
        </div>
      )}
    </section>
  );
}
