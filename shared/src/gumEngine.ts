import { compileSafeFormula } from "./safeFormula";

export type UncertaintyMode = "abs" | "pct";

export interface Executor {
  cat: string;
  name: string;
  signedAt?: string | null;
}

export interface EquipmentItem {
  id?: string;
  param: string;
  name: string;
  range: string;
  unit: string;
  error: string;
  mode: UncertaintyMode;
  serialNumber?: string;
}

export interface VariableMeta {
  unit: string;
  U: number;
  k: number;
  mode: UncertaintyMode;
}

export interface VariableMetaInput {
  unit: string;
  U: string | number;
  k: string | number;
  mode: UncertaintyMode;
}

export interface CorrelationPair {
  v1: string;
  v2: string;
}

export interface GumCalculationInput {
  resultSymbol: string;
  resultUnit: string;
  formula: string;
  variables: string[];
  meta: Record<string, VariableMeta>;
  rows: Array<Record<string, number>>;
  correlations: CorrelationPair[];
  normMin?: number | null;
  normMax?: number | null;
  precisionMode?: "auto" | number;
}

export interface GumVariableStats {
  n: number;
  mean: number;
  sd: number;
  uA: number;
  uB: number;
  ui: number;
  ci: number;
  contribution: number;
  unit: string;
}

export interface GumCorrelationDetail {
  v1: string;
  v2: string;
  r: number;
  term: number;
}

export interface GumDecisionResult {
  normMin: number | null;
  normMax: number | null;
  pFrom: number;
  pTo: number;
  compliant: boolean;
  status: "MUVOFIQ" | "NOMUVOFIQ";
}

export interface GumCalculationResult {
  resultSymbol: string;
  resultUnit: string;
  y: number;
  uC: number;
  veff: number;
  k: number;
  U: number;
  decimals: number;
  detailDecimals: number;
  covSum: number;
  correlationDetails: GumCorrelationDetail[];
  stats: Record<string, GumVariableStats>;
  decision: GumDecisionResult;
}

export const EXECUTOR_CATEGORIES = [
  "Laboratoriya mudiri",
  "Sektor boshlig‘i",
  "Yetakchi mutaxassis",
  "1-toifali muhandis",
  "2-toifali muhandis",
] as const;

export const CATEGORY_RANK: Record<string, number> = {
  "Laboratoriya mudiri": 1,
  "Sektor boshlig‘i": 2,
  "Yetakchi mutaxassis": 3,
  "1-toifali muhandis": 4,
  "2-toifali muhandis": 5,
};

export interface FormulaPreset {
  key: "gost15588" | "density" | "power" | "root_sum";
  name: string;
  description: string;
  normStd: string;
  methodStd: string;
  resultSymbol: string;
  resultUnit: string;
  formula: string;
  variables: string[];
  equipment: EquipmentItem[];
  meta: Record<string, VariableMetaInput>;
  rows: Array<Record<string, string>>;
  correlations: CorrelationPair[];
  normMin: string;
  normMax: string;
}

export const FORMULA_PRESETS: FormulaPreset[] = [
  {
    key: "gost15588",
    name: "GOST 15588-2014 (X = F·1000/(l·b))",
    description: "Issiqlik izolyatsiya plitasi egilish/siqilish mustahkamligi",
    normStd: "GOST 15588-2014 p. 4,3",
    methodStd: "GOST 15588-2014 p. 7,5",
    resultSymbol: "X",
    resultUnit: "kPa",
    formula: "F*1000/(l*b)",
    variables: ["F", "l", "b"],
    equipment: [
      { param: "F", name: "Razrivnoy mashina", range: "0-1000", unit: "N", error: "0.36", mode: "pct" },
      { param: "l", name: "Lineyka", range: "0-300", unit: "mm", error: "0.06", mode: "pct" },
      { param: "b", name: "Shtangensirkul", range: "0-125", unit: "mm", error: "0.02", mode: "abs" },
    ],
    meta: {
      F: { unit: "N", U: "0.36", k: "2", mode: "pct" },
      l: { unit: "mm", U: "0.06", k: "2", mode: "pct" },
      b: { unit: "mm", U: "0.02", k: "2", mode: "abs" },
    },
    rows: [
      { F: "93.8", l: "50", b: "50" },
      { F: "94.5", l: "51", b: "49" },
      { F: "96.8", l: "49", b: "51" },
    ],
    correlations: [{ v1: "l", v2: "b" }],
    normMin: "38.00",
    normMax: "50.00",
  },
  {
    key: "density",
    name: "Zichlik (ρ = m/V)",
    description: "Massa va hajm bo‘yicha modda zichligi",
    normStd: "",
    methodStd: "",
    resultSymbol: "ρ",
    resultUnit: "g/cm³",
    formula: "m/V",
    variables: ["m", "V"],
    equipment: [
      { param: "m", name: "Tarozi", range: "0-200", unit: "g", error: "0.01", mode: "abs" },
      { param: "V", name: "Menzurka", range: "0-100", unit: "cm³", error: "0.05", mode: "abs" },
    ],
    meta: {
      m: { unit: "g", U: "0.01", k: "2", mode: "abs" },
      V: { unit: "cm³", U: "0.05", k: "2", mode: "abs" },
    },
    rows: [
      { m: "10.02", V: "5.00" },
      { m: "10.05", V: "5.02" },
      { m: "10.01", V: "4.99" },
    ],
    correlations: [],
    normMin: "",
    normMax: "",
  },
  {
    key: "power",
    name: "Elektr quvvati (P = U·I)",
    description: "Kuchlanish va tok kuchi bo‘yicha elektr quvvati",
    normStd: "",
    methodStd: "",
    resultSymbol: "P",
    resultUnit: "W",
    formula: "U*I",
    variables: ["U", "I"],
    equipment: [
      { param: "U", name: "Voltmetr", range: "0-500", unit: "V", error: "0.2", mode: "abs" },
      { param: "I", name: "Ampermetr", range: "0-10", unit: "A", error: "0.05", mode: "abs" },
    ],
    meta: {
      U: { unit: "V", U: "0.2", k: "2", mode: "abs" },
      I: { unit: "A", U: "0.05", k: "2", mode: "abs" },
    },
    rows: [
      { U: "220.1", I: "1.52" },
      { U: "219.8", I: "1.50" },
      { U: "220.4", I: "1.53" },
    ],
    correlations: [],
    normMin: "",
    normMax: "",
  },
  {
    key: "root_sum",
    name: "Gipotenuza (√(a² + b²))",
    description: "Ikki katet bo‘yicha gipotenuza uzunligi",
    normStd: "",
    methodStd: "",
    resultSymbol: "c",
    resultUnit: "mm",
    formula: "sqrt(a^2 + b^2)",
    variables: ["a", "b"],
    equipment: [
      { param: "a", name: "Mikrometr", range: "0-50", unit: "mm", error: "0.02", mode: "abs" },
      { param: "b", name: "Mikrometr", range: "0-50", unit: "mm", error: "0.02", mode: "abs" },
    ],
    meta: {
      a: { unit: "mm", U: "0.02", k: "2", mode: "abs" },
      b: { unit: "mm", U: "0.02", k: "2", mode: "abs" },
    },
    rows: [
      { a: "3.00", b: "4.00" },
      { a: "3.01", b: "4.02" },
      { a: "2.99", b: "3.99" },
    ],
    correlations: [],
    normMin: "",
    normMax: "",
  },
];

export function sortExecutors<T extends { cat: string; name: string }>(executors: T[]): T[] {
  return [...executors].sort((a, b) => {
    const ra = CATEGORY_RANK[a.cat] ?? 99;
    const rb = CATEGORY_RANK[b.cat] ?? 99;
    if (ra !== rb) return ra - rb;
    return a.name.localeCompare(b.name, "uz");
  });
}

export function parseNum(s: unknown): number {
  if (s === null || s === undefined) return NaN;
  const t = String(s).trim().replace(",", ".");
  return t === "" ? NaN : parseFloat(t);
}

export function fmt(num: number, dec = 4): string {
  if (!Number.isFinite(num)) return "-";
  return Number(num).toFixed(dec);
}

export function erf(x: number): number {
  const sign = x >= 0 ? 1 : -1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t *
      Math.exp(-ax * ax);
  return sign * y;
}

export function normCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

export function mean(arr: number[]): number {
  if (!arr.length) return NaN;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

export function stdev(arr: number[]): number {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, x) => s + (x - m) ** 2, 0) / (arr.length - 1));
}

export function pearsonR(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 2) return 0;
  const xs = x.slice(0, n);
  const ys = y.slice(0, n);
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  return dx2 * dy2 === 0 ? 0 : num / Math.sqrt(dx2 * dy2);
}

export function getCoverageK(veff: number): number {
  if (!Number.isFinite(veff) || veff >= 20) return 2.0;
  if (veff < 1) return 1.65;
  const tbl: Array<[number, number]> = [
    [1, 13.97],
    [2, 4.53],
    [3, 3.31],
    [4, 2.87],
    [5, 2.65],
    [6, 2.52],
    [8, 2.37],
    [10, 2.28],
    [20, 2.13],
  ];
  for (let i = 0; i < tbl.length - 1; i++) {
    const [v1, k1] = tbl[i];
    const [v2, k2] = tbl[i + 1];
    if (veff >= v1 && veff <= v2) {
      return k1 + ((k2 - k1) * (veff - v1)) / (v2 - v1);
    }
  }
  return 2.0;
}

export function getEffectiveDecimals(U: number, precisionMode: "auto" | number = "auto"): number {
  if (precisionMode !== "auto") {
    return Math.min(8, Math.max(0, Math.round(Number(precisionMode))));
  }
  if (!Number.isFinite(U) || U === 0) return 4;
  return Math.min(8, Math.max(2, -Math.floor(Math.log10(Math.abs(U))) + 1));
}

export function calculateGum(input: GumCalculationInput): GumCalculationResult {
  const {
    resultSymbol,
    resultUnit,
    formula,
    variables,
    meta,
    rows,
    correlations,
    normMin,
    normMax,
    precisionMode = "auto",
  } = input;

  const cleanVars = variables.map((v) => v.trim()).filter(Boolean);
  if (!cleanVars.length) {
    throw new Error("Kamida bitta kirish kattaligini kiriting!");
  }

  const evalExpr = compileSafeFormula(formula, cleanVars);

  const evalVec = (vec: number[]): number => {
    const scope: Record<string, number> = {};
    cleanVars.forEach((v, idx) => {
      scope[v] = vec[idx];
    });
    return evalExpr(scope);
  };

  const stats: Record<string, GumVariableStats> = {};
  const valueSeries: Record<string, number[]> = {};

  for (const v of cleanVars) {
    const vals = rows.map((r) => Number(r[v])).filter((x) => Number.isFinite(x));
    if (!vals.length) {
      throw new Error(`Kirish kattaligi "${v}" uchun kamida 1 ta sonli qiymat kerak.`);
    }
    valueSeries[v] = vals;
    const m = mean(vals);
    const n = vals.length;
    const sd = n >= 2 ? stdev(vals) : 0;
    const uA = n >= 2 ? sd / Math.sqrt(n) : 0;
    const mMeta = meta[v] || { unit: "", U: 0, k: 2, mode: "abs" };
    const rawU = Number(mMeta.U) || 0;
    const uDev = mMeta.mode === "pct" ? (Math.abs(m) * rawU) / 100 : rawU;
    const kDev = Number(mMeta.k) > 0 ? Number(mMeta.k) : 2;
    const uB = uDev / kDev;
    const ui = Math.sqrt(uA * uA + uB * uB);
    stats[v] = {
      n,
      mean: m,
      sd,
      uA,
      uB,
      ui,
      ci: 0,
      contribution: 0,
      unit: mMeta.unit || "",
    };
  }

  const meansVec = cleanVars.map((v) => stats[v].mean);
  const rowResults = rows
    .map((r) => cleanVars.map((v) => Number(r[v])))
    .filter((vec) => vec.every((x) => Number.isFinite(x)))
    .map((vec) => evalVec(vec))
    .filter((x) => Number.isFinite(x));

  const y = rowResults.length ? mean(rowResults) : evalVec(meansVec);
  if (!Number.isFinite(y)) {
    throw new Error("Formula natijasi chekli son emas.");
  }

  cleanVars.forEach((v, idx) => {
    const h = Math.max(Math.abs(stats[v].mean) * 1e-6, 1e-8);
    const plus = [...meansVec];
    plus[idx] += h;
    const minus = [...meansVec];
    minus[idx] -= h;
    const ci = (evalVec(plus) - evalVec(minus)) / (2 * h);
    stats[v].ci = ci;
    stats[v].contribution = Math.abs(ci * stats[v].ui);
  });

  let varSum = 0;
  let denomWS = 0;
  let covSum = 0;
  const correlationDetails: GumCorrelationDetail[] = [];

  for (const v of cleanVars) {
    const s = stats[v];
    varSum += (s.ci * s.ui) ** 2;
    if (s.n >= 2 && s.uA > 0) {
      denomWS += (s.ci * s.uA) ** 4 / (s.n - 1);
    }
  }

  for (const pair of correlations) {
    if (!stats[pair.v1] || !stats[pair.v2] || pair.v1 === pair.v2) continue;
    const s1 = stats[pair.v1];
    const s2 = stats[pair.v2];
    const r = pearsonR(valueSeries[pair.v1], valueSeries[pair.v2]);
    const term = 2 * s1.ci * s1.uA * s2.ci * s2.uA * r;
    covSum += term;
    varSum += term;
    correlationDetails.push({ v1: pair.v1, v2: pair.v2, r, term });
  }

  const uC = Math.sqrt(Math.max(0, varSum));
  const veff = denomWS > 0 ? uC ** 4 / denomWS : Number.POSITIVE_INFINITY;
  const k = getCoverageK(veff);
  const U = k * uC;

  const hasMin = typeof normMin === "number" && Number.isFinite(normMin);
  const hasMax = typeof normMax === "number" && Number.isFinite(normMax);
  const pFrom = hasMin
    ? uC > 0
      ? (1 - normCdf((normMin - y) / uC)) * 100
      : y >= normMin
        ? 100
        : 0
    : 100;
  const pTo = hasMax
    ? uC > 0
      ? normCdf((normMax - y) / uC) * 100
      : y <= normMax
        ? 100
        : 0
    : 100;
  const compliant = (!hasMin || pFrom >= 95) && (!hasMax || pTo >= 95);

  const decimals = getEffectiveDecimals(U, precisionMode);
  const detailDecimals = Math.min(8, Math.max(decimals + 1, 4));

  return {
    resultSymbol,
    resultUnit,
    y,
    uC,
    veff,
    k,
    U,
    decimals,
    detailDecimals,
    covSum,
    correlationDetails,
    stats,
    decision: {
      normMin: hasMin ? normMin : null,
      normMax: hasMax ? normMax : null,
      pFrom,
      pTo,
      compliant,
      status: compliant ? "MUVOFIQ" : "NOMUVOFIQ",
    },
  };
}
