import { useEffect, useState } from "react";
import {
  type GumCalculationInput,
  type GumCalculationResult,
  type MonteCarloResult,
  fmt,
  runMonteCarlo,
  uncertaintyBudget,
} from "@shared/index";
import { Area, AreaChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Alert, btn } from "./ui";

const DIST_LABEL = { normal: "normal", rectangular: "to‘g‘ri burchakli", triangular: "uchburchak" };

export function BudgetBars({ result }: { result: GumCalculationResult }) {
  return (
    <div className="space-y-2">
      {uncertaintyBudget(result).map((r) => (
        <div key={r.variable} className="grid grid-cols-[72px_1fr_64px] items-center gap-3 text-sm">
          <span className="font-mono font-bold truncate">{r.variable}</span>
          <div className="h-3 rounded bg-slate-100 overflow-hidden">
            <div className="h-full rounded bg-sky-700" style={{ width: `${r.percent}%` }} />
          </div>
          <span className="font-mono text-right">{fmt(r.percent, 1)}%</span>
        </div>
      ))}
      {result.covSum !== 0 && (
        <p className="text-[11px] text-slate-500">Ulushlar korrelyatsiya hadisiz, (cᵢ·uᵢ)² bo‘yicha hisoblangan.</p>
      )}
    </div>
  );
}

export function UncertaintyAnalysis({
  input,
  result,
}: {
  input: GumCalculationInput;
  result: GumCalculationResult;
}) {
  const [mc, setMc] = useState<MonteCarloResult | null>(null);
  const [typeA, setTypeA] = useState<"t" | "normal">("t");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => setMc(null), [input, typeA]);

  const run = () => {
    setBusy(true);
    setError("");
    window.setTimeout(() => {
      try {
        setMc(runMonteCarlo(input, result, { typeA, probability: Math.min(result.coverageProbability, 99.9) }));
      } catch (err: any) {
        setError(err?.message || "Monte-Karlo hisobida xato");
      } finally {
        setBusy(false);
      }
    }, 20);
  };

  const dec = result.detailDecimals;
  const ratio = mc && result.U > 0 ? mc.halfWidth / result.U : null;

  return (
    <section className="bg-white border border-slate-300 rounded-2xl shadow-sm">
      <div className="px-4 py-3 bg-gradient-to-r from-slate-50 to-sky-50 border-b border-slate-300 rounded-t-2xl font-bold text-xs uppercase text-slate-800 flex items-center gap-2">
        <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200 font-mono">06</span>
        Noaniqlik byudjeti va Monte-Karlo tekshiruvi
      </div>
      <div className="p-4 space-y-5">
        <div>
          <h3 className="text-sm font-bold mb-2">Har bir kattalikning ulushi</h3>
          <BudgetBars result={result} />
        </div>
        <div className="border-t border-slate-200 pt-4 space-y-3">
          <div className="flex items-end justify-between gap-3 flex-wrap">
            <div>
              <h3 className="text-sm font-bold">Monte-Karlo (GUM 1-qo‘shimcha)</h3>
              <p className="text-xs text-slate-500">200 000 ta sinov, natija takrorlanadigan (seed = 20261)</p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <select
                aria-label="A turi taqsimoti"
                value={typeA}
                onChange={(e) => setTypeA(e.target.value as "t" | "normal")}
                className="px-2 py-1.5 border border-slate-300 rounded-lg text-xs"
              >
                <option value="t">A turi: t-taqsimot (kam o‘lchash)</option>
                <option value="normal">A turi: normal taqsimot</option>
              </select>
              <button type="button" onClick={run} disabled={busy} className={btn.primary}>
                {busy ? "Hisoblanmoqda..." : "Tekshirish"}
              </button>
            </div>
          </div>
          <Alert>{error}</Alert>
          {mc && (
            <>
              <table className="w-full text-xs border border-slate-200 border-collapse text-center [&_td]:border [&_td]:p-2 [&_th]:border [&_th]:p-2">
                <thead className="bg-slate-100">
                  <tr><th className="text-left">Usul</th><th>y</th><th>u(y)</th><th>U</th><th>Oraliq ({mc.probability}%)</th></tr>
                </thead>
                <tbody className="font-mono">
                  <tr>
                    <td className="text-left font-sans font-semibold">GUM</td>
                    <td>{fmt(result.y, dec)}</td><td>{fmt(result.uC, dec)}</td><td>{fmt(result.U, dec)}</td>
                    <td>[{fmt(result.y - result.U, dec)}; {fmt(result.y + result.U, dec)}]</td>
                  </tr>
                  <tr>
                    <td className="text-left font-sans font-semibold">Monte-Karlo</td>
                    <td>{fmt(mc.median, dec)}</td><td>{mc.sd === null ? "cheksiz*" : fmt(mc.sd, dec)}</td><td>{fmt(mc.halfWidth, dec)}</td>
                    <td>[{fmt(mc.low, dec)}; {fmt(mc.high, dec)}]</td>
                  </tr>
                </tbody>
              </table>
              {mc.sd === null && (
                <p className="text-[11px] text-slate-500">* O‘lchashlar soni n ≤ 3 bo‘lsa, t-taqsimot dispersiyasi cheksiz; faqat oraliqni ishlating.</p>
              )}
              {ratio !== null && ratio > 1.2 && (
                <Alert kind="warn">
                  Monte-Karlo oralig‘i GUM natijasidan {fmt(ratio, 1)} marta keng. Odatda sababi — o‘lchashlar soni kam yoki model nochiziqli. O‘lchashlar sonini oshiring yoki k ni qayta ko‘rib chiqing.
                </Alert>
              )}
              {ratio !== null && ratio <= 1.2 && ratio >= 0.8 && (
                <Alert kind="ok">Ikki usul natijasi yaqin (nisbat {fmt(ratio, 2)}).</Alert>
              )}
              {ratio !== null && ratio < 0.8 && (
                <Alert kind="warn">GUM natijasi ehtiyotkor: Monte-Karlo oralig‘i torroq (nisbat {fmt(ratio, 2)}).</Alert>
              )}
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={mc.histogram} margin={{ top: 8, right: 12, bottom: 0, left: 12 }}>
                    <XAxis dataKey="x" type="number" domain={["dataMin", "dataMax"]} tickFormatter={(v) => fmt(v, result.decimals)} fontSize={11} />
                    <YAxis hide />
                    <Tooltip formatter={(v) => fmt(Number(v), 4)} labelFormatter={(v) => `${result.resultSymbol} = ${fmt(Number(v), dec)}`} />
                    <ReferenceArea x1={mc.low} x2={mc.high} fill="#0369a1" fillOpacity={0.08} ifOverflow="hidden" />
                    <Area dataKey="density" name="Zichlik" type="step" stroke="#0369a1" fill="#0369a1" fillOpacity={0.25} isAnimationActive={false} />
                    <ReferenceLine x={result.y - result.U} stroke="#b45309" strokeDasharray="4 3" />
                    <ReferenceLine x={result.y + result.U} stroke="#b45309" strokeDasharray="4 3" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] text-slate-500">
                Moviy soha — Monte-Karlo oralig‘i, uzuq chiziqlar — GUM bo‘yicha y ± U. B turi taqsimotlari k bo‘yicha:{" "}
                {Object.entries(mc.distributions).map(([v, d]) => `${v} — ${DIST_LABEL[d]}`).join(", ")}.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
