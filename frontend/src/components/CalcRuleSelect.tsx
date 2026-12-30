import { type CalcMode, type CoverageDistribution, type CoverageMethod, TABLE_G1_NORMAL, TABLE_G1_RECTANGULAR } from "@shared/index";

export interface CalcRule {
  calcMode: CalcMode;
  coverageMethod: CoverageMethod;
  coverageDistribution: CoverageDistribution;
  coverageProbability: number;
}

const encode = (r: CalcRule) =>
  r.calcMode === "legacy"
    ? "legacy"
    : `${r.coverageMethod}:${r.coverageMethod === "table_g1" ? r.coverageDistribution : "normal"}:${r.coverageProbability}`;

function decode(value: string): CalcRule {
  if (value === "legacy") {
    return { calcMode: "legacy", coverageMethod: "student_t", coverageDistribution: "normal", coverageProbability: 95.45 };
  }
  const [method, distribution, p] = value.split(":");
  return {
    calcMode: "gum",
    coverageMethod: method as CoverageMethod,
    coverageDistribution: distribution as CoverageDistribution,
    coverageProbability: Number(p),
  };
}

/** One choice for how the coverage factor k is obtained. */
export function CalcRuleSelect({ rule, onChange, disabled, className }: { rule: CalcRule; onChange: (r: CalcRule) => void; disabled?: boolean; className?: string }) {
  const value = encode(rule);
  const student = [95, 95.45, ...(rule.calcMode === "gum" && rule.coverageMethod === "student_t" ? [rule.coverageProbability] : [])];
  return (
    <select aria-label="Hisoblash rejimi va k" disabled={disabled} value={value} onChange={(e) => onChange(decode(e.target.value))} className={className}>
      <optgroup label="GUM: k erkinlik darajasidan (Student t)">
        {[...new Set(student)].map((p) => (
          <option key={p} value={`student_t:normal:${p}`}>P = {String(p).replace(".", ",")}%</option>
        ))}
      </optgroup>
      <optgroup label="GUM: o‘zgarmas k (G.1-jadval, normal)">
        {TABLE_G1_NORMAL.map((r) => <option key={r.p} value={`table_g1:normal:${r.p}`}>{r.label}</option>)}
      </optgroup>
      <optgroup label="GUM: o‘zgarmas k (to‘g‘ri burchakli)">
        {TABLE_G1_RECTANGULAR.map((r) => <option key={r.p} value={`table_g1:rectangular:${r.p}`}>{r.label}</option>)}
      </optgroup>
      <optgroup label="Eski kalkulyator">
        <option value="legacy">Legacy: eski k jadvali</option>
      </optgroup>
    </select>
  );
}
