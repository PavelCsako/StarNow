"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  BarStack,
  CartesianGrid,
  LabelList,
  Rectangle,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCompact } from "@/lib/format";
import { SERIES, VIZ, fmtAxis, fmtInt, fmtPct, hourLabel, shortMonth } from "./viz-theme";

// Graficele recharts din zona Label. Bare subțiri (max. 24px), capăt rotunjit 4px, drepte la bază;
// 2px de fundal între segmentele stivuite (contur în culoarea cardului); grilă și axe discrete.
// Tooltip-ul pune valoarea în față și numele seriei după, cu o linie scurtă în culoarea seriei.

const TICK = { fill: VIZ.inkMuted, fontSize: 12 };
const CURSOR = { fill: VIZ.hover };

type TipRow = { label: string; value: string; color?: string };
type TipProps = { active?: boolean; payload?: ReadonlyArray<{ payload?: unknown }> };

function TipBox({ title, rows }: { title: string; rows: TipRow[] }) {
  return (
    <div className="rounded-xl border border-line bg-popover px-3 py-2 text-sm shadow-lg">
      <p className="mb-1 text-xs text-muted-foreground">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center gap-2">
          {r.color && <span className="inline-block h-0.5 w-3 rounded-full" style={{ background: r.color }} />}
          <span className="font-semibold tabular-nums">{r.value}</span>
          <span className="text-muted-foreground">{r.label}</span>
        </p>
      ))}
    </div>
  );
}

/** Tooltip generic: construiește rândurile din punctul de date de sub cursor. */
function tip<T>(build: (row: T) => { title: string; rows: TipRow[] }) {
  return function Tip({ active, payload }: TipProps) {
    const row = payload?.[0]?.payload as T | undefined;
    if (!active || !row) return null;
    const { title, rows } = build(row);
    return <TipBox title={title} rows={rows} />;
  };
}

function splitRows(official: number, fans: number): TipRow[] {
  return [
    { label: SERIES.official.label, value: fmtInt(official), color: VIZ.official },
    { label: SERIES.fans.label, value: fmtInt(fans), color: VIZ.fans },
    { label: "total", value: fmtInt(official + fans) },
  ];
}

export type MonthPoint = { month: string; label: string; official: number; fans: number };

const MonthTip = tip<MonthPoint>((m) => ({ title: m.label, rows: splitRows(m.official, m.fans) }));

/** Vizualizări pe lună, stivuite: conturi oficiale + fan page-uri. */
export function MonthlyViewsChart({ data, height = 300 }: { data: MonthPoint[]; height?: number }) {
  return (
    <div className="w-full" style={{ height }} role="img" aria-label="Grafic: vizualizări pe lună, conturi oficiale și fan page-uri">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height }}>
        <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={VIZ.grid} />
          <XAxis dataKey="label" tickFormatter={shortMonth} tickLine={false} axisLine={{ stroke: VIZ.axis }} tick={TICK} minTickGap={4} />
          <YAxis tickFormatter={fmtAxis} tickLine={false} axisLine={false} width={60} tick={TICK} />
          <Tooltip content={<MonthTip />} cursor={CURSOR} />
          <BarStack radius={[4, 4, 0, 0]}>
            <Bar dataKey="official" fill={VIZ.official} stroke={VIZ.surface} strokeWidth={2} maxBarSize={24} />
            <Bar dataKey="fans" fill={VIZ.fans} stroke={VIZ.surface} strokeWidth={2} maxBarSize={24} />
          </BarStack>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export type ArtistRow = { id: string; name: string; official: number; fans: number; total: number };

const ArtistTip = tip<ArtistRow>((a) => ({ title: a.name, rows: splitRows(a.official, a.fans) }));

const shortName = (name: string) => (name.length > 15 ? `${name.slice(0, 14)}…` : name);

/** Top artiști după vizualizări: bare orizontale stivuite, totalul la capăt. Click pe rând = dashboard-ul artistului. */
export function TopArtistsChart({ rows, onPick }: { rows: ArtistRow[]; onPick: (id: string) => void }) {
  const height = rows.length * 34 + 8;
  return (
    <div className="w-full" style={{ height }} role="img" aria-label="Grafic: artiștii cu cele mai multe vizualizări">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 440, height }}>
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 0, right: 64, left: 0, bottom: 0 }}
          onClick={(state) => {
            const row = rows[Number(state.activeIndex)];
            if (row) onPick(row.id);
          }}
          style={{ cursor: "pointer" }}
        >
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="name"
            width={112}
            tickFormatter={shortName}
            tickLine={false}
            axisLine={false}
            interval={0}
            tick={{ fill: VIZ.ink, fontSize: 13 }}
          />
          <Tooltip content={<ArtistTip />} cursor={CURSOR} />
          <BarStack radius={[0, 4, 4, 0]}>
            <Bar dataKey="official" fill={VIZ.official} stroke={VIZ.surface} strokeWidth={2} maxBarSize={22} />
            <Bar dataKey="fans" fill={VIZ.fans} stroke={VIZ.surface} strokeWidth={2} maxBarSize={22}>
              <LabelList dataKey="total" position="right" formatter={(v) => formatCompact(Number(v))} fill={VIZ.ink} fontSize={13} />
            </Bar>
          </BarStack>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

type FollowerPoint = { label: string; followers: number };
const FollowerTip = tip<FollowerPoint>((p) => ({ title: p.label, rows: [{ label: "urmăritori", value: fmtInt(p.followers), color: VIZ.gold }] }));

/** Creșterea urmăritorilor (o linie, cu punct pe ultima valoare). */
export function FollowersChart({ data, height = 300 }: { data: FollowerPoint[]; height?: number }) {
  const last = data[data.length - 1];
  return (
    <div className="w-full" style={{ height }} role="img" aria-label="Grafic: urmăritori la final de lună">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 360, height }}>
        <AreaChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={VIZ.grid} />
          <XAxis dataKey="label" tickFormatter={shortMonth} tickLine={false} axisLine={{ stroke: VIZ.axis }} tick={TICK} minTickGap={8} />
          <YAxis tickFormatter={fmtAxis} domain={["auto", "auto"]} tickLine={false} axisLine={false} width={60} tick={TICK} />
          <Tooltip content={<FollowerTip />} cursor={{ stroke: VIZ.inkMuted, strokeWidth: 1 }} />
          <Area
            type="monotone"
            dataKey="followers"
            stroke={VIZ.gold}
            strokeWidth={2}
            fill={VIZ.gold}
            fillOpacity={0.1}
            dot={false}
            activeDot={{ r: 5, fill: VIZ.gold, stroke: VIZ.surface, strokeWidth: 2 }}
          />
          {last && <ReferenceDot x={last.label} y={last.followers} r={5} fill={VIZ.gold} stroke={VIZ.surface} strokeWidth={2} />}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

type AgePoint = { range: string; share: number };
const AgeTip = tip<AgePoint>((a) => ({ title: `${a.range} ani`, rows: [{ label: "din public", value: fmtPct(a.share), color: VIZ.gold }] }));

/** Vârsta publicului: coloane în ordinea grupelor, procentul pe fiecare. */
export function AgesChart({ ages, height = 220 }: { ages: AgePoint[]; height?: number }) {
  return (
    <div className="w-full" style={{ height }} role="img" aria-label="Grafic: vârsta publicului">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height }}>
        <BarChart data={ages} margin={{ top: 22, right: 4, left: 4, bottom: 0 }}>
          <XAxis dataKey="range" tickLine={false} axisLine={{ stroke: VIZ.axis }} tick={TICK} interval={0} />
          <YAxis hide domain={[0, "dataMax"]} />
          <Tooltip content={<AgeTip />} cursor={CURSOR} />
          <Bar dataKey="share" fill={VIZ.gold} radius={[4, 4, 0, 0]} maxBarSize={24}>
            <LabelList dataKey="share" position="top" formatter={(v) => fmtPct(Number(v))} fill={VIZ.ink} fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

type HourPoint = { hour: number; label: string; value: number };
const HourTip = tip<HourPoint>((h) => ({ title: h.label, rows: [{ label: "din vârful zilei", value: fmtPct(h.value) }] }));

/** Activitatea publicului pe ore: ora cea mai bună în auriu, restul în gri. */
export function HoursChart({ hours, best, height = 220 }: { hours: number[]; best: number; height?: number }) {
  const data: HourPoint[] = hours.map((value, hour) => ({ hour, label: hourLabel(hour), value }));
  return (
    <div className="w-full" style={{ height }} role="img" aria-label={`Grafic: activitatea publicului pe ore, maxim la ${hourLabel(best)}`}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height }}>
        <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} stroke={VIZ.grid} />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: VIZ.axis }} tick={TICK} interval={2} />
          <YAxis domain={[0, 1]} ticks={[0, 0.5, 1]} tickFormatter={(v: number) => fmtPct(v)} tickLine={false} axisLine={false} width={44} tick={TICK} />
          <Tooltip content={<HourTip />} cursor={CURSOR} />
          <Bar
            dataKey="value"
            maxBarSize={24}
            radius={[4, 4, 0, 0]}
            shape={(props) => <Rectangle {...props} fill={props.index === best ? VIZ.gold : VIZ.muted} />}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
