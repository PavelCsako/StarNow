"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DailyPoint } from "./metrics";

// Culorile seriilor. Oficial = --chart-1. Pentru fan page-uri NU folosim --chart-2 (#228b22): scriptul de validare a
// paletei îl dă picat față de --chart-1 (distanță 13,3 din 15 necesar, greu de deosebit și cu vedere normală), iar --chart-3
// e și mai aproape (10,8). Violetul #7a5cd6 trece toate verificările (distanță 32 față de verde, și pentru daltonism).
export const OFFICIAL_COLOR = "var(--chart-1)";
export const FAN_COLOR = "var(--fan-violet)"; // #7a5cd6 noaptea, #6a4cc6 ziua (globals.css)

const TEXT_MUTED = "var(--muted-foreground)"; // pe ambele teme

const fmt = (n: number) => n.toLocaleString("ro-RO");
const compact = new Intl.NumberFormat("ro-RO", { notation: "compact", maximumFractionDigits: 1 });

type TipProps = {
  active?: boolean;
  label?: string;
  payload?: ReadonlyArray<{ dataKey?: string | number; value?: number }>;
};

// Tooltip-ul: aceeași informație pentru ambele serii la ziua aleasă. Valoarea e în față, numele în spate.
function ReachTooltip({ active, label, payload }: TipProps) {
  if (!active || !payload?.length) return null;
  const official = payload.find((p) => p.dataKey === "official")?.value ?? 0;
  const fans = payload.find((p) => p.dataKey === "fans")?.value ?? 0;
  const rows = [
    { name: "Cont oficial", value: official, color: OFFICIAL_COLOR },
    { name: "Fan page-uri", value: fans, color: FAN_COLOR },
  ];
  return (
    <div className="rounded-xl border border-line bg-popover px-3 py-2 text-sm shadow-lg">
      <p className="mb-1 text-xs text-muted-foreground">{label}</p>
      {rows.map((r) => (
        <p key={r.name} className="flex items-center gap-2">
          <span className="inline-block h-0.5 w-3" style={{ background: r.color }} />
          <span className="font-semibold tabular-nums">{fmt(r.value)}</span>
          <span className="text-muted-foreground">{r.name}</span>
        </p>
      ))}
    </div>
  );
}

// Reach-ul cumulat în timp, cont oficial vs. fan page-uri. Seriile NU sunt stivuite: fiecare pornește de la zero și arată propria valoare.
export function ReachChart({ daily }: { daily: DailyPoint[] }) {
  const last = daily[daily.length - 1];

  return (
    <div className="flex flex-col gap-3 rounded-[20px] border border-line bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-xl font-semibold">Reach cumulat pe zile</h2>
        {/* Legenda: pătrățelul poartă culoarea, textul rămâne în culoarea de text. */}
        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <li className="flex items-center gap-2">
            <span className="inline-block size-3 rounded-sm" style={{ background: OFFICIAL_COLOR }} />
            Cont oficial {last && <b className="tabular-nums">{fmt(last.official)}</b>}
          </li>
          <li className="flex items-center gap-2">
            <span className="inline-block size-3 rounded-sm" style={{ background: FAN_COLOR }} />
            Fan page-uri {last && <b className="tabular-nums">{fmt(last.fans)}</b>}
          </li>
        </ul>
      </div>

      <div className="h-80 w-full" role="img" aria-label="Grafic: reach cumulat pe zile, cont oficial și fan page-uri">
        {daily.length === 0 ? (
          <p className="flex h-full items-center justify-center text-muted-foreground">Nicio statistică încă.</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 900, height: 320 }}>
            <AreaChart data={daily} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: TEXT_MUTED, fontSize: 13 }} />
              <YAxis
                tickFormatter={(v: number) => compact.format(v)}
                tickLine={false}
                axisLine={false}
                width={56}
                tick={{ fill: TEXT_MUTED, fontSize: 13 }}
              />
              <Tooltip content={<ReachTooltip />} cursor={{ stroke: TEXT_MUTED, strokeWidth: 1 }} />
              <Area
                type="monotone"
                dataKey="official"
                stroke={OFFICIAL_COLOR}
                strokeWidth={2}
                fill={OFFICIAL_COLOR}
                fillOpacity={0.12}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="fans"
                stroke={FAN_COLOR}
                strokeWidth={2}
                fill={FAN_COLOR}
                fillOpacity={0.12}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Varianta tabel: aceleași cifre, fără să depinzi de culori sau de hover. */}
      {daily.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">Vezi tabelul</summary>
          <table className="mt-2 w-full text-left tabular-nums">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="py-1 font-normal">Ziua</th>
                <th className="py-1 font-normal">Cont oficial</th>
                <th className="py-1 font-normal">Fan page-uri</th>
                <th className="py-1 font-normal">Total</th>
              </tr>
            </thead>
            <tbody>
              {daily.map((d) => (
                <tr key={d.day} className="border-t border-line">
                  <td className="py-1">{d.label}</td>
                  <td>{fmt(d.official)}</td>
                  <td>{fmt(d.fans)}</td>
                  <td>{fmt(d.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </div>
  );
}
