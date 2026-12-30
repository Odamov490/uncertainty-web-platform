import { parseNum } from "./gumEngine";

export const DISTRIBUTIONS = {
  normal: { name: "Normal (U/k)", divisor: 2 },
  rectangular: { name: "To‘g‘ri burchakli", divisor: Math.sqrt(3) },
  triangular: { name: "Uchburchak", divisor: Math.sqrt(6) },
  u_shaped: { name: "U-simon", divisor: Math.SQRT2 },
  standard: { name: "Standart noaniqlik", divisor: 1 },
} as const;
export type DistributionKind = keyof typeof DISTRIBUTIONS;

export interface BudgetSource {
  name: string;
  distribution: DistributionKind;
  value: string;
  /** Empty = the usual divisor of the distribution. */
  divisor: string;
  sensitivity: string;
}

/** Contribution |c|·u of each source, their share in u_c² and U = k·u_c. Sources are independent. */
export function calcBudget(sources: BudgetSource[], k = 2) {
  if (!sources.length) throw new Error("Kamida bitta noaniqlik manbasini kiriting");
  const rows = sources.map((s, i) => {
    const value = parseNum(s.value);
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(`${i + 1}-manba (${s.name || "nomsiz"}): qiymat 0 yoki musbat son bo‘lishi kerak`);
    }
    const divisor = s.divisor.trim() ? parseNum(s.divisor) : DISTRIBUTIONS[s.distribution].divisor;
    if (!Number.isFinite(divisor) || divisor <= 0) throw new Error(`${i + 1}-manba: bo‘luvchi musbat son bo‘lishi kerak`);
    const c = s.sensitivity.trim() ? parseNum(s.sensitivity) : 1;
    if (!Number.isFinite(c)) throw new Error(`${i + 1}-manba: sezgirlik koeffitsienti son bo‘lishi kerak`);
    const u = value / divisor;
    return { name: s.name, value, divisor, sensitivity: c, u, contribution: Math.abs(c) * u, sharePct: 0 };
  });
  const uc = Math.sqrt(rows.reduce((a, r) => a + r.contribution ** 2, 0));
  for (const r of rows) r.sharePct = uc > 0 ? (r.contribution ** 2 / uc ** 2) * 100 : 0;
  return { rows, uc, k, U: k * uc };
}
