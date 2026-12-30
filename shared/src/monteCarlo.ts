import type { GumCalculationInput, GumCalculationResult } from "./gumEngine";
import { compileSafeFormula } from "./safeFormula";
import { mean, stdev } from "./stats";

export type TypeBDistribution = "normal" | "rectangular" | "triangular";

export interface MonteCarloOptions {
  trials?: number;
  seed?: number;
  /** "t": scaled t-distribution as in GUM Supplement 1; "normal": Gaussian for type A. */
  typeA?: "t" | "normal";
  probability?: number;
}

export interface MonteCarloResult {
  trials: number;
  seed: number;
  typeA: "t" | "normal";
  probability: number;
  mean: number;
  median: number;
  /** null when a t-distribution with <= 2 degrees of freedom makes the variance infinite. */
  sd: number | null;
  low: number;
  high: number;
  halfWidth: number;
  histogram: Array<{ x: number; density: number }>;
  distributions: Record<string, TypeBDistribution>;
}

export function inferTypeBDistribution(k: number): TypeBDistribution {
  if (Math.abs(k - Math.sqrt(3)) < 0.01) return "rectangular";
  if (Math.abs(k - Math.sqrt(6)) < 0.01) return "triangular";
  return "normal";
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cholesky(m: number[][]): number[][] {
  const n = m.length;
  const L = m.map(() => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let s = m[i][j];
      for (let p = 0; p < j; p++) s -= L[i][p] * L[j][p];
      if (i === j) L[i][i] = Math.sqrt(Math.max(0, s));
      else L[i][j] = L[j][j] > 1e-9 ? s / L[j][j] : 0;
    }
  }
  return L;
}

/** Propagation of distributions (JCGM 101:2008, GUM Supplement 1). */
export function runMonteCarlo(
  input: GumCalculationInput,
  gum: GumCalculationResult,
  options: MonteCarloOptions = {}
): MonteCarloResult {
  const trials = Math.min(1_000_000, Math.max(1000, Math.round(options.trials ?? 200_000)));
  const seed = options.seed ?? 20261;
  const typeA = options.typeA ?? "t";
  const probability = options.probability ?? 95;
  const vars = input.variables.map((v) => v.trim()).filter(Boolean);
  const f = compileSafeFormula(input.formula, vars);
  const rand = mulberry32(seed);
  const gauss = () =>
    Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

  const idx = new Map(vars.map((v, i) => [v, i]));
  const R: number[][] = vars.map((_, i) => vars.map((__, j) => (i === j ? 1 : 0)));
  const group = vars.map((_, i) => i);
  for (const c of gum.correlationDetails) {
    const i = idx.get(c.v1);
    const j = idx.get(c.v2);
    if (i === undefined || j === undefined) continue;
    R[i][j] = R[j][i] = c.r;
    const from = group[j];
    const to = group[i];
    group.forEach((g, q) => {
      if (g === from) group[q] = to;
    });
  }
  const L = cholesky(R);

  const params = vars.map((v) => {
    const s = gum.stats[v];
    const k = Number(input.meta[v]?.k) > 0 ? Number(input.meta[v].k) : 2;
    return { mean: s.mean, uA: s.uA, uB: s.uB, k, dist: inferTypeBDistribution(k), dof: s.n - 1 };
  });
  // Correlated variables share one chi-square draw (multivariate t).
  const groupDof = new Map<number, number>();
  params.forEach((p, i) => {
    if (p.uA > 0) groupDof.set(group[i], Math.min(groupDof.get(group[i]) ?? Infinity, p.dof));
  });

  const ys = new Float64Array(trials);
  const z = new Array<number>(vars.length);
  const scope: Record<string, number> = {};
  let valid = 0;
  for (let t = 0; t < trials; t++) {
    for (let i = 0; i < vars.length; i++) z[i] = gauss();
    const scale = new Map<number, number>();
    if (typeA === "t") {
      groupDof.forEach((dof, g) => {
        if (dof > 100) return;
        let chi = 0;
        for (let q = 0; q < dof; q++) chi += gauss() ** 2;
        scale.set(g, Math.sqrt(dof / chi));
      });
    }
    for (let i = 0; i < vars.length; i++) {
      const p = params[i];
      let zc = 0;
      for (let j = 0; j <= i; j++) zc += L[i][j] * z[j];
      let x = p.mean + p.uA * zc * (scale.get(group[i]) ?? 1);
      if (p.uB > 0) {
        if (p.dist === "rectangular") x += p.uB * p.k * (2 * rand() - 1);
        else if (p.dist === "triangular") x += p.uB * p.k * (rand() + rand() - 1);
        else x += p.uB * gauss();
      }
      scope[vars[i]] = x;
    }
    let y = NaN;
    try {
      y = f(scope);
    } catch {
      y = NaN;
    }
    if (Number.isFinite(y)) ys[valid++] = y;
  }
  if (valid < trials * 0.99) {
    throw new Error("Monte-Karlo: sinovlarning 1% dan ko‘pida formula aniqlanmagan qiymat berdi.");
  }

  const sorted = ys.subarray(0, valid).sort();
  const q = (p: number) => sorted[Math.min(valid - 1, Math.max(0, Math.round(p * (valid - 1))))];
  const tail = (1 - probability / 100) / 2;
  const low = q(tail);
  const high = q(1 - tail);
  const finiteVariance = typeA === "normal" || [...groupDof.values()].every((d) => d > 2);
  const arr = Array.from(sorted);

  const lo = q(0.005);
  const hi = q(0.995);
  const bins = 50;
  const width = (hi - lo) / bins;
  const counts = new Array<number>(bins).fill(0);
  if (width > 0) {
    for (const y of arr) {
      if (y < lo || y > hi) continue;
      counts[Math.min(bins - 1, Math.floor((y - lo) / width))]++;
    }
  }

  return {
    trials: valid,
    seed,
    typeA,
    probability,
    mean: mean(arr),
    median: q(0.5),
    sd: finiteVariance ? stdev(arr) : null,
    low,
    high,
    halfWidth: (high - low) / 2,
    histogram:
      width > 0
        ? counts.map((c, i) => ({ x: lo + (i + 0.5) * width, density: c / (valid * width) }))
        : [],
    distributions: Object.fromEntries(vars.map((v, i) => [v, params[i].dist])),
  };
}

export interface BudgetRow {
  variable: string;
  contribution: number;
  percent: number;
}

/** Share of each input in the sum of squared contributions (correlation terms excluded). */
export function uncertaintyBudget(gum: GumCalculationResult): BudgetRow[] {
  const rows = Object.entries(gum.stats).map(([variable, s]) => ({
    variable,
    contribution: s.contribution,
  }));
  const total = rows.reduce((acc, r) => acc + r.contribution ** 2, 0);
  return rows
    .map((r) => ({ ...r, percent: total > 0 ? (r.contribution ** 2 / total) * 100 : 0 }))
    .sort((a, b) => b.percent - a.percent);
}
