import { useEffect, useState } from "react";
import { Area, AreaChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { type GumCalculationInput, type GumCalculationResult, type MonteCarloResult, runMonteCarlo, uncertaintyBudget } from "@shared/index";
import { t } from "../i18n/uz";
import { num, plain } from "../lib/format";
import { Alert, Button, Select } from "./ui/index";

const T = t.calc;

/** Share of each source; the largest one comes first. */
export function ShareBars({ rows, note }: { rows: Array<{ name: string; percent: number }>; note?: string }) {
  return (
    <div>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.name} className="grid grid-cols-[minmax(48px,auto)_1fr_64px] items-center gap-3 text-sm">
            <span className="break-words">{r.name}</span>
            <span className="h-2.5 overflow-hidden rounded-r bg-sunken"><span className="block h-full rounded-r bg-primary" style={{ width: `${r.percent}%` }} /></span>
            <span className="text-right font-mono">{num(r.percent, 1)} %</span>
          </li>
        ))}
      </ul>
      {note && <p className="mt-2 text-xs text-muted">{note}</p>}
    </div>
  );
}
export const GumShares = ({ result }: { result: GumCalculationResult }) => (
  <ShareBars rows={uncertaintyBudget(result).map((r) => ({ name: r.variable, percent: r.percent }))} note={result.covSum !== 0 ? T.shareNote : undefined} />
);

export function MonteCarlo({ input, result: g }: { input: GumCalculationInput; result: GumCalculationResult }) {
  const [mc, setMc] = useState<MonteCarloResult | null>(null);
  const [typeA, setTypeA] = useState<"t" | "normal">("t");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setMc(null), [input, typeA]);
  const run = () => {
    setBusy(true);
    setError("");
    // Lets the button show its busy state before the calculation occupies the page.
    window.setTimeout(() => {
      try {
        setMc(runMonteCarlo(input, g, { typeA, probability: Math.min(g.coverageProbability, 99.9) }));
      } catch (err: any) {
        setError(err.message);
      } finally {
        setBusy(false);
      }
    }, 30);
  };
  const d = g.detailDecimals;
  const ratio = mc && g.U > 0 ? mc.halfWidth / g.U : null;
  const cell = "border-t border-line px-2 py-2 text-right font-mono first:text-left first:font-sans";
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{T.mcLead}</p>
      <div className="flex flex-wrap gap-2">
        <Select aria-label={T.mcTypeA} className="w-auto max-w-full" value={typeA} onChange={(e) => setTypeA(e.target.value as "t" | "normal")} options={[{ value: "t", label: `${T.mcTypeA}: ${T.mcT}` }, { value: "normal", label: `${T.mcTypeA}: ${T.mcNormal}` }]} />
        <Button loading={busy} onClick={run}>{T.mcRun}</Button>
      </div>
      <Alert>{error}</Alert>
      {mc && (
        <>
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="text-right text-muted [&_th]:px-2 [&_th]:py-1 [&_th]:font-medium"><th className="text-left">{T.mcMethod}</th><th>y</th><th>u(y)</th><th>U</th><th>{T.mcInterval}, {plain(mc.probability)} %</th></tr></thead>
            <tbody>
              <tr><td className={cell}>GUM</td><td className={cell}>{num(g.y, d)}</td><td className={cell}>{num(g.uC, d)}</td><td className={cell}>{num(g.U, d)}</td><td className={cell}>{num(g.y - g.U, d)} … {num(g.y + g.U, d)}</td></tr>
              <tr><td className={cell}>Monte-Karlo</td><td className={cell}>{num(mc.median, d)}</td><td className={cell}>{mc.sd === null ? T.mcInfinite : num(mc.sd, d)}</td><td className={cell}>{num(mc.halfWidth, d)}</td><td className={cell}>{num(mc.low, d)} … {num(mc.high, d)}</td></tr>
            </tbody>
          </table></div>
          {mc.sd === null && <p className="text-xs text-muted">{T.mcInfiniteHint}</p>}
          {ratio !== null && <Alert tone={ratio > 1.2 || ratio < 0.8 ? "warn" : "ok"} title={`${ratio > 1.2 ? T.mcWide : ratio < 0.8 ? T.mcNarrow : T.mcClose}: ${num(ratio, 2)}`}>{ratio > 1.2 && T.mcWideHint}</Alert>}
          <div className="h-52">
            <ResponsiveContainer>
              <AreaChart data={mc.histogram} margin={{ top: 8, right: 12, bottom: 0, left: 12 }}>
                <XAxis dataKey="x" type="number" domain={["dataMin", "dataMax"]} tickFormatter={(v) => num(v, g.decimals)} tick={{ fill: "rgb(var(--muted))", fontSize: 11 }} stroke="rgb(var(--line))" />
                <YAxis hide />
                <Tooltip content={({ active, payload }) => active && payload?.[0] ? <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg"><div className="font-mono font-semibold">{num(payload[0].payload.x, d)} {g.resultUnit}</div><div className="text-muted">{T.density}: {num(payload[0].payload.density, 4)}</div></div> : null} />
                <ReferenceArea x1={mc.low} x2={mc.high} fill="rgb(var(--primary))" fillOpacity={0.08} ifOverflow="hidden" />
                <Area dataKey="density" type="step" stroke="rgb(var(--primary))" strokeWidth={2} fill="rgb(var(--primary))" fillOpacity={0.15} isAnimationActive={false} />
                <ReferenceLine x={g.y - g.U} stroke="rgb(var(--ink))" strokeDasharray="4 3" />
                <ReferenceLine x={g.y + g.U} stroke="rgb(var(--ink))" strokeDasharray="4 3" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-muted">{T.mcLegend}</p>
        </>
      )}
    </div>
  );
}
