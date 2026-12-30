import { type MethodCriteriaInput, type MethodEvaluation, fmt } from "@shared/index";
import { CartesianGrid, ComposedChart, Line, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from "recharts";
import { reportTable } from "./ReportSheet";

type Row = [string, string, string, boolean | null];

export function MethodResult({ result: r, criteria: c }: { result: MethodEvaluation; criteria: MethodCriteriaInput }) {
  const rows: Row[] = [];
  if (r.b1) {
    rows.push(["Takrorlanuvchanlik RSD", `${fmt(r.b1.rsdPct, 3)}% (n = ${r.b1.n}, x̄ = ${fmt(r.b1.mean, 4)}, s = ${fmt(r.b1.s, 5)})`, c.maxRsdPct ? `≤ ${c.maxRsdPct}%` : "—", r.b1.rsdPass]);
    if (r.b1.chi2 !== null) rows.push(["Takrorlanuvchanlik χ² testi", fmt(r.b1.chi2, 3), `≤ ${fmt(r.b1.chi2Crit as number, 3)}`, r.b1.chi2Pass]);
    rows.push(["Takrorlanuvchanlik chegarasi r = 2,8·s", fmt(r.b1.repeatabilityLimit, 5), "—", null]);
  }
  if (r.b2) {
    const lim = c.maxRsdIpPct || c.maxRsdPct;
    rows.push(["Oraliq aniqlik RSD (ANOVA)", `${fmt(r.b2.rsdIP, 3)}%`, lim ? `≤ ${lim}%` : "—", lim ? r.b2.compliant : null]);
  }
  if (r.b3) {
    rows.push(["Siljish (bias)", fmt(r.b3.bias, 5), "—", null]);
    rows.push(["Qaytarilish (recovery)", `${fmt(r.b3.recoveryPct, 2)}%`, c.recMin && c.recMax ? `${c.recMin}–${c.recMax}%` : "—", r.b3.recPass]);
    rows.push(["En", fmt(r.b3.en, 3), "|En| ≤ 1", r.b3.enPass]);
    rows.push(["Siljishning t-testi", fmt(r.b3.tStat, 3), `< ${fmt(r.b3.tCrit, 3)}`, !r.b3.biasSignificant]);
  }
  if (r.b4) {
    rows.push(["Chiziqlilik R²", fmt(r.b4.r2, 5), c.minR2 ? `≥ ${c.minR2}` : "—", c.minR2 ? r.b4.r2Pass : null]);
    rows.push(["Regressiya tenglamasi", `y = ${fmt(r.b4.slope, 5)}·x ${r.b4.intercept < 0 ? "−" : "+"} ${fmt(Math.abs(r.b4.intercept), 5)}`, "—", null]);
  }
  if (r.b5) {
    rows.push(["Aniqlash chegarasi LOD", fmt(r.b5.lod, 5), "—", null]);
    rows.push(["Miqdoriy aniqlash chegarasi LOQ", fmt(r.b5.loq, 5), c.maxLoq ? `≤ ${c.maxLoq}` : "—", r.b5.compliant ?? null]);
  }
  if (r.b6) {
    rows.push(["Kengaytirilgan noaniqlik U (k = 2)", `${fmt(r.b6.UPct, 2)}%`, c.maxUPct ? `≤ ${c.maxUPct}%` : "—", r.b6.compliant ?? null]);
  }
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <table className={reportTable}>
          <thead><tr><th className="text-left">Ko‘rsatkich</th><th className="text-left">Natija</th><th>Mezon</th><th>Baho</th></tr></thead>
          <tbody>
            {rows.map(([name, value, crit, pass]) => (
              <tr key={name}>
                <td>{name}</td>
                <td className="font-mono">{value}</td>
                <td className="text-center">{crit}</td>
                <td className={`text-center font-bold ${pass === false ? "text-rose-800" : pass ? "text-emerald-800" : "text-slate-400"}`}>{pass === null ? "—" : pass ? "Bajarildi" : "Bajarilmadi"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {r.b3 && c.recMin && c.recMax && (
        <p className="text-[11px] text-slate-500">To‘g‘rilik bo‘yicha xulosa qaytarilish oralig‘iga qarab chiqariladi; En va t-testi ma’lumot uchun.</p>
      )}
      {r.b4 && (
        <figure className="break-inside-avoid">
          <figcaption className="text-xs font-semibold mb-1">Kalibrlash grafigi</figcaption>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={r.b4.residuals as any[]} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#e2e8f0" />
                <XAxis dataKey="x" type="number" domain={["auto", "auto"]} fontSize={11} />
                <YAxis domain={["auto", "auto"]} fontSize={11} />
                <Tooltip formatter={(v) => fmt(Number(v), 5)} />
                <Line dataKey="yHat" name="Regressiya" stroke="#64748b" dot={false} isAnimationActive={false} />
                <Scatter dataKey="y" name="O‘lchangan" fill="#0369a1" isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </figure>
      )}
    </div>
  );
}
