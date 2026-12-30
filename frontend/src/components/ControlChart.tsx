import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "framer-motion";
import { CONTROL_RULES, calcControlChart } from "@shared/index";
import { t } from "../i18n/uz";
import { date, num, plain } from "../lib/format";
import { ticks } from "../lib/ticks";

export interface ChartPoint { id: string; date: string; value: number; note?: string }
export interface ChartSeries { centerValue: number | null; sdValue: number | null; baselineCount: number; rules: string[]; unit: string; points: ChartPoint[] }
const color = (name: string) => `rgb(var(--${name}))`;

/** Limits and violations of a series, or null while there are fewer than two points. */
export function useControlChart(s: ChartSeries) {
  return useMemo(() => (s.points.length < 2 ? null : calcControlChart(s.points.map((p) => p.value), { center: s.centerValue ?? undefined, sd: s.sdValue ?? undefined, baselineCount: s.baselineCount, rules: s.rules })), [s]);
}
export const chartDecimals = (sd: number) => (sd > 0 ? Math.min(6, Math.max(1, 2 - Math.floor(Math.log10(sd)))) : 2);

/** Shewhart chart: centre line, ±2s and ±3s, marked rule violations. */
export function ControlChart({ series, height = 320 }: { series: ChartSeries; height?: number }) {
  const chart = useControlChart(series);
  const still = useReducedMotion();
  if (!chart) return <p className="rounded-lg bg-sunken px-4 py-8 text-center text-sm text-muted">{t.chart.needTwo}</p>;
  const d = chartDecimals(chart.sd);
  const broken = new Map<number, string[]>();
  for (const v of chart.violations) broken.set(v.index, [...(broken.get(v.index) ?? []), v.rule]);
  const data = series.points.map((p, i) => ({ ...p, i: i + 1, rules: broken.get(i) }));
  const spread = chart.sd > 0 ? chart.sd * 3.6 : Math.max(1e-9, Math.abs(chart.center) * 0.01);
  const domain = [Math.min(chart.center - spread, ...chart.values), Math.max(chart.center + spread, ...chart.values)];
  const line = (y: number, text: string, tone: string, dash?: string) => (
    <ReferenceLine y={y} stroke={color(tone)} strokeWidth={1} strokeDasharray={dash} label={{ value: text, position: "right", fill: color("muted"), fontSize: 11 }} />
  );
  return (
    <div style={{ height }} role="img" aria-label={`${chart.violations.length ? t.chart.outOfControl : t.chart.inControl}. ${t.chart.center}: ${num(chart.center, d)}`}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 12, right: 40, bottom: 4, left: 4 }}>
          <CartesianGrid vertical={false} stroke={color("line")} strokeOpacity={0.5} />
          <ReferenceArea y1={chart.lcl2} y2={chart.ucl2} fill={color("ok")} fillOpacity={0.05} />
          <XAxis dataKey="i" type="number" domain={[1, "dataMax"]} allowDecimals={false} tick={{ fill: color("muted"), fontSize: 11 }} stroke={color("line")} tickLine={false} />
          <YAxis domain={domain} ticks={ticks(domain[0], domain[1])} tickFormatter={(v) => num(v, d)} tick={{ fill: color("muted"), fontSize: 11 }} stroke={color("line")} tickLine={false} width={64} />
          {line(chart.center, "x̄", "ink")}
          {line(chart.ucl2, "+2s", "warn", "4 4")}
          {line(chart.lcl2, "−2s", "warn", "4 4")}
          {line(chart.ucl3, "+3s", "bad")}
          {line(chart.lcl3, "−3s", "bad")}
          <Tooltip
            cursor={{ stroke: color("muted"), strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              const p = active && (payload?.[0]?.payload as (typeof data)[number] | undefined);
              if (!p) return null;
              return (
                <div className="max-w-[260px] rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg">
                  <div className="font-mono text-sm font-semibold">{plain(p.value)} {series.unit}</div>
                  <div className="text-muted">{t.chart.point} {p.i}, {date(p.date)}</div>
                  {p.note && <div>{p.note}</div>}
                  {p.rules?.map((r) => <div key={r} className="font-semibold text-bad">{CONTROL_RULES[r as keyof typeof CONTROL_RULES] ?? r}</div>)}
                </div>
              );
            }}
          />
          <Line
            dataKey="value" stroke={color("primary")} strokeWidth={2} isAnimationActive={!still} animationDuration={700}
            activeDot={{ r: 6, stroke: color("surface"), strokeWidth: 2 }}
            dot={({ cx, cy, payload, index }: any) => payload.rules
              ? <g key={index} className="violation-dot"><circle cx={cx} cy={cy} r={8} fill="none" stroke={color("bad")} strokeWidth={2} /><circle cx={cx} cy={cy} r={4} fill={color("bad")} /></g>
              : <circle key={index} cx={cx} cy={cy} r={4} fill={color("primary")} stroke={color("surface")} strokeWidth={2} />}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
