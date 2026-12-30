import { type CalcMode, FORMULA_PRESETS, calculateGum, parseNum } from "./gumEngine";
import { compileSafeFormula } from "./safeFormula";
import { chi2Inv, fInv, normalCdf, studentTInv } from "./stats";
import {
  calcComparison,
  calcGuardBandCheck,
  calcLinearity,
  calcLodLoq,
  calcRepeatability,
  calcTrueness,
} from "./verification";

export interface ControlCaseResult {
  group: string;
  name: string;
  expected: number | string;
  actual: number | string;
  diff: number | null;
  tolerance: number | null;
  passed: boolean;
}

/** Runs one of the built-in presets with its sample data. */
export function calculatePreset(key: string, calcMode: CalcMode = "gum") {
  const p = FORMULA_PRESETS.find((x) => x.key === key);
  if (!p) throw new Error(`Namuna topilmadi: ${key}`);
  return calculateGum({
    resultSymbol: p.resultSymbol,
    resultUnit: p.resultUnit,
    formula: p.formula,
    variables: p.variables,
    meta: Object.fromEntries(
      p.variables.map((v) => [v, { ...p.meta[v], U: parseNum(p.meta[v].U), k: parseNum(p.meta[v].k) }])
    ),
    rows: p.rows.map((r) => Object.fromEntries(p.variables.map((v) => [v, parseNum(r[v])]))),
    correlations: p.correlations,
    normMin: p.normMin ? parseNum(p.normMin) : null,
    normMax: p.normMax ? parseNum(p.normMax) : null,
    calcMode,
  });
}

/**
 * Reference cases with independently known answers. The unit tests and the
 * software validation screen (ISO/IEC 17025, 7.11) both run exactly this list.
 */
export function runControlSuite(): ControlCaseResult[] {
  const out: ControlCaseResult[] = [];
  const text = (group: string, name: string, actual: string, expected: string) =>
    out.push({ group, name, expected, actual, diff: null, tolerance: null, passed: actual === expected });
  /** Tolerance: 1e-6 relative, but never tighter than the rounding of the reference value. */
  const num = (group: string, name: string, actual: number, reference: string) => {
    const expected = Number(reference);
    const rounding = 0.5 * 10 ** -(reference.split(".")[1]?.length ?? 0);
    const tolerance = Math.max(Math.abs(expected) * 1e-6, rounding) * (1 + 1e-9) + 1e-12;
    const diff = actual - expected;
    out.push({ group, name, expected, actual, diff, tolerance, passed: Math.abs(diff) <= tolerance });
  };

  const G = "Noaniqlik (standart namuna, legacy)";
  const g = calculatePreset("gost15588", "legacy");
  num(G, "y", g.y, "38.0235401");
  num(G, "u_c", g.uC, "0.3691172");
  num(G, "ν_eff", g.veff, "0.4057462");
  num(G, "k", g.k, "1.65");
  num(G, "U", g.U, "0.6090433");
  num(G, "r(l,b)", g.correlationDetails[0].r, "-1.0");
  const vars: Array<[string, string, string, string, string, string]> = [
    ["F", "95.033333", "0.906152", "0.171060", "0.922157", "0.4"],
    ["l", "50", "0.577350", "0.015", "0.577545", "-0.760267"],
    ["b", "50", "0.577350", "0.010", "0.577437", "-0.760267"],
  ];
  // References quoted with few digits are exact values; pad them so rounding does not loosen the check.
  const exact = (s: string) => ((s.split(".")[1]?.length ?? 0) < 6 ? Number(s).toFixed(9) : s);
  for (const [v, m, uA, uB, ui, ci] of vars) {
    const s = g.stats[v];
    num(G, `${v}: o‘rtacha`, s.mean, exact(m));
    num(G, `${v}: u_A`, s.uA, exact(uA));
    num(G, `${v}: u_B`, s.uB, exact(uB));
    num(G, `${v}: u_i`, s.ui, exact(ui));
    num(G, `${v}: c_i`, s.ci, exact(ci));
  }
  num(G, "P_dan, %", g.decision.pFrom, "52.5425");
  num(G, "P_gacha, %", g.decision.pTo, "100.0000");
  text(G, "Xulosa", g.decision.status, "NOMUVOFIQ");

  const S = "Statistik kvantillar";
  num(S, "t 0,975 (1)", studentTInv(0.975, 1), "12.706205");
  num(S, "t 0,975 (4)", studentTInv(0.975, 4), "2.776445");
  num(S, "t 0,975 (9)", studentTInv(0.975, 9), "2.262157");
  num(S, "χ² 0,95 (9)", chi2Inv(0.95, 9), "16.918978");
  num(S, "χ² 0,05 (9)", chi2Inv(0.05, 9), "3.325113");
  num(S, "χ² 0,975 (9)", chi2Inv(0.975, 9), "19.022768");
  num(S, "F 0,95 (9, 9)", fInv(0.95, 9, 9), "3.178893");
  num(S, "Φ(1,959964)", normalCdf(1.959963985), "0.975000000");

  const x = [10.12, 10.08, 10.15, 10.11, 10.09, 10.14, 10.1, 10.13, 10.07, 10.12];
  const R = "Takrorlanuvchanlik (B1)";
  const b1 = calcRepeatability({ values: x, sigmaR: 0.03 });
  num(R, "O‘rtacha", b1.mean, "10.1110000");
  num(R, "s", b1.s, "0.0260128");
  num(R, "RSD, %", b1.rsdPct, "0.257272");
  num(R, "r = 2,8·s", b1.repeatabilityLimit, "0.0728359");
  num(R, "χ²", b1.chi2 as number, "6.766667");
  num(R, "χ² chegarasi", b1.chi2Crit as number, "16.918978");
  text(R, "Xulosa", b1.status, "MUVOFIQ");

  const T = "To‘g‘rilik (B3)";
  const b3 = calcTrueness({ values: x, muRef: 10, uRef: 0.02, kRef: 2 });
  num(T, "Siljish", b3.bias, "0.1110000");
  num(T, "Qayta tiklanish, %", b3.recoveryPct, "101.110000");
  num(T, "t", b3.tStat, "5.132805");
  num(T, "t chegarasi", b3.tCrit, "2.262157");
  num(T, "En", b3.en, "2.566403");
  text(T, "Siljish", b3.biasSignificant ? "MUHIM" : "MUHIM EMAS", "MUHIM");
  text(T, "Xulosa", b3.enPass ? "MUVOFIQ" : "NOMUVOFIQ", "NOMUVOFIQ");

  const L = "Chiziqlilik, LOD, LOQ (B4, B5)";
  const b4 = calcLinearity({ x: [1, 2, 3, 4, 5, 6], y: [0.101, 0.198, 0.305, 0.399, 0.502, 0.598] });
  const b5 = calcLodLoq({ method: "linearity", syx: b4.syx, slope: b4.slope });
  num(L, "Qiyalik", b4.slope, "0.0997429");
  num(L, "Kesishma", b4.intercept, "0.0014000");
  num(L, "r", b4.r, "0.9998956");
  num(L, "R²", b4.r2, "0.9997913");
  num(L, "s_y/x", b4.syx, "0.00301425");
  num(L, "LOD", b5.lod, "0.0997268");
  num(L, "LOQ", b5.loq, "0.3022023");

  const Q = "Qaror qoidalari";
  const z = calcComparison({ xLab: 10.3, xRef: 10, sigmaPt: 0.15 });
  num(Q, "z-ball", z.z as number, "2.000000000");
  text(Q, "|z| = 2 chegarasi", z.zStatus as string, "QONIQARLI");
  const mpe = calcGuardBandCheck(0.04, 0.03, 0.08);
  num(Q, "|E| + U", mpe.total, "0.070000000");
  text(Q, "Himoya polosasi", mpe.status, "MUVOFIQ");

  const P = "Formula";
  const f = (expr: string, scope: Record<string, number>) => compileSafeFormula(expr, Object.keys(scope))(scope);
  num(P, "min(a,b) + max(a,b)", f("min(a,b)+max(a,b)", { a: 3, b: 9 }), "12.000000000");
  num(P, "nthroot(3, x)", f("nthroot(3, x)", { x: 8 }), "2.000000000");
  num(P, "sqrt(0,36·x)", f("sqrt(0,36*x)", { x: 100 }), "6.000000000");
  return out;
}
