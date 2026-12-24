import { compile } from "mathjs";
import { getCoverageK, mean, normCdf, pearsonR, stdev } from "../utils/mathStats";

export interface VariableMeta {
  unit: string;
  U: number;
  k: number;
  mode: "abs" | "pct";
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

export function calculateGum(input: GumCalculationInput) {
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

  const normalizedExpr = formula
    .replace(/·/g, "*")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/,/g, ".")
    .replace(/\^/g, "^");

  const compiled = compile(normalizedExpr);

  const evalFn = (vec: number[]) => {
    const scope: Record<string, number> = {};
    variables.forEach((v, idx) => {
      scope[v] = vec[idx];
    });
    const val = Number(compiled.evaluate(scope));
    return val;
  };

  const stats: Record<
    string,
    {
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
  > = {};

  const valueSeries: Record<string, number[]> = {};

  for (const v of variables) {
    const vals = rows
      .map((r) => Number(r[v]))
      .filter((x) => Number.isFinite(x));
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

  const meansVec = variables.map((v) => stats[v].mean);
  const rowResults = rows
    .map((r) => variables.map((v) => Number(r[v])))
    .filter((vec) => vec.every((x) => Number.isFinite(x)))
    .map((vec) => evalFn(vec))
    .filter((x) => Number.isFinite(x));

  const y = rowResults.length ? mean(rowResults) : evalFn(meansVec);
  if (!Number.isFinite(y)) {
    throw new Error("Formula natijasi chekli son emas.");
  }

  variables.forEach((v, idx) => {
    const h = Math.max(Math.abs(stats[v].mean) * 1e-6, 1e-8);
    const plus = [...meansVec];
    plus[idx] += h;
    const minus = [...meansVec];
    minus[idx] -= h;
    const ci = (evalFn(plus) - evalFn(minus)) / (2 * h);
    stats[v].ci = ci;
    stats[v].contribution = Math.abs(ci * stats[v].ui);
  });

  let varSum = 0;
  let denomWS = 0;
  let covSum = 0;
  const correlationDetails: Array<{
    v1: string;
    v2: string;
    r: number;
    term: number;
  }> = [];

  for (const v of variables) {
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

  let decimals = 4;
  if (precisionMode === "auto") {
    decimals = !Number.isFinite(U) || U === 0
      ? 4
      : Math.min(8, Math.max(2, -Math.floor(Math.log10(Math.abs(U))) + 1));
  } else {
    decimals = Math.min(8, Math.max(0, Number(precisionMode)));
  }

  return {
    resultSymbol,
    resultUnit,
    y,
    uC,
    veff,
    k,
    U,
    decimals,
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
