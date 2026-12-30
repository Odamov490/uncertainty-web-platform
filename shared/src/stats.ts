/**
 * Pure TypeScript statistical distributions & regression helpers
 * Used by both frontend and backend (zero external dependencies).
 */

export function mean(arr: number[]): number {
  if (!arr.length) return NaN;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

export function stdev(arr: number[]): number {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, x) => s + (x - m) ** 2, 0) / (arr.length - 1));
}

export function rsdPct(arr: number[]): number {
  const m = mean(arr);
  if (!Number.isFinite(m) || m === 0 || arr.length < 2) return 0;
  return (stdev(arr) / Math.abs(m)) * 100;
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

/** Abramowitz & Stegun 7.1.26, the approximation used by the original HTML calculator (error < 1.5e-7). */
export function erfLegacy(x: number): number {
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

/** erf(x) = P(1/2, x²), accurate to ~1e-12. */
export function erf(x: number): number {
  if (!Number.isFinite(x)) return x > 0 ? 1 : -1;
  return Math.sign(x) * regIncompleteGammaLower(0.5, x * x);
}

export function normalCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

// Peter Acklam's rational approximation for inverse normal CDF (~1e-9 accuracy)
export function normalInv(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
    1.38357751867269e2, -3.066479806614716e1, 2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
    6.680131188771972e1, -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838,
    -2.549732539343734, 4.374664141464968, 2.938163982698783,
  ];
  const d = [
    7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416,
  ];
  const plow = 0.02425;
  const phigh = 1 - plow;
  let q: number;
  let r: number;
  if (p < plow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  if (p <= phigh) {
    q = p - 0.5;
    r = q * q;
    return (
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
    );
  }
  q = Math.sqrt(-2 * Math.log(1 - p));
  return -(
    (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  );
}

// Lanczos approximation for log-gamma
export function logGamma(z: number): number {
  const g = 7;
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  z -= 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) {
    x += p[i] / (z + i);
  }
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

// Regularized incomplete beta function I_x(a, b) via Lentz continued fraction
function betaContinuedFraction(x: number, a: number, b: number): number {
  const MAX_IT = 200;
  const EPS = 3e-12;
  const FPMIN = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAX_IT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

export function regIncompleteBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betaContinuedFraction(x, a, b)) / a;
  }
  return 1 - (bt * betaContinuedFraction(1 - x, b, a)) / b;
}

// Lower regularized incomplete gamma function P(a, x)
export function regIncompleteGammaLower(a: number, x: number): number {
  if (x <= 0) return 0;
  const EPS = 1e-12;
  const MAX_IT = 200;
  const gln = logGamma(a);
  if (x < a + 1) {
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let n = 1; n <= MAX_IT; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * EPS) break;
    }
    return sum * Math.exp(-x + a * Math.log(x) - gln);
  }
  // Upper continued fraction
  const FPMIN = 1e-30;
  let b = x + 1 - a;
  let c = 1 / FPMIN;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= MAX_IT; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = b + an / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return 1 - Math.exp(-x + a * Math.log(x) - gln) * h;
}

export function studentTCdf(t: number, df: number): number {
  if (df <= 0) return NaN;
  if (!Number.isFinite(df)) return normalCdf(t);
  if (t === 0) return 0.5;
  const x = df / (df + t * t);
  const ib = 0.5 * regIncompleteBeta(x, df / 2, 0.5);
  return t > 0 ? 1 - ib : ib;
}

export function studentTInv(p: number, df: number): number {
  if (Number.isNaN(p) || Number.isNaN(df)) return NaN;
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  if (!Number.isFinite(df)) return normalInv(p);
  if (df <= 0) return NaN;
  if (p === 0.5) return 0;
  if (p < 0.5) return -studentTInv(1 - p, df);
  // Bisection on [0, hi]
  let lo = 0;
  let hi = 10;
  while (studentTCdf(hi, df) < p && hi < 1e6) {
    hi *= 2;
  }
  for (let i = 0; i < 100; i++) {
    const mid = 0.5 * (lo + hi);
    if (studentTCdf(mid, df) < p) lo = mid;
    else hi = mid;
    if (hi - lo < 1e-11 * Math.max(1, mid)) break;
  }
  return 0.5 * (lo + hi);
}

export function chi2Cdf(x: number, df: number): number {
  if (x <= 0) return 0;
  if (df <= 0) return NaN;
  return regIncompleteGammaLower(df / 2, x / 2);
}

export function chi2Inv(p: number, df: number): number {
  if (p <= 0) return 0;
  if (p >= 1) return Infinity;
  if (df <= 0) return NaN;
  let lo = 0;
  let hi = Math.max(df * 2, 10);
  while (chi2Cdf(hi, df) < p && hi < 1e8) {
    hi *= 2;
  }
  for (let i = 0; i < 100; i++) {
    const mid = 0.5 * (lo + hi);
    if (chi2Cdf(mid, df) < p) lo = mid;
    else hi = mid;
    if (hi - lo < 1e-11 * Math.max(1, mid)) break;
  }
  return 0.5 * (lo + hi);
}

export function fCdf(x: number, d1: number, d2: number): number {
  if (x <= 0) return 0;
  if (d1 <= 0 || d2 <= 0) return NaN;
  const u = (d1 * x) / (d1 * x + d2);
  return regIncompleteBeta(u, d1 / 2, d2 / 2);
}

export function fInv(p: number, d1: number, d2: number): number {
  if (p <= 0) return 0;
  if (p >= 1) return Infinity;
  if (d1 <= 0 || d2 <= 0) return NaN;
  let lo = 0;
  let hi = 10;
  while (fCdf(hi, d1, d2) < p && hi < 1e8) {
    hi *= 2;
  }
  for (let i = 0; i < 100; i++) {
    const mid = 0.5 * (lo + hi);
    if (fCdf(mid, d1, d2) < p) lo = mid;
    else hi = mid;
    if (hi - lo < 1e-11 * Math.max(1, mid)) break;
  }
  return 0.5 * (lo + hi);
}

export interface LinearRegressionResult {
  n: number;
  slope: number;
  intercept: number;
  r: number;
  r2: number;
  syx: number;
  seSlope: number;
  seIntercept: number;
  ciSlope95: [number, number];
  ciIntercept95: [number, number];
  interceptIncludesZero: boolean;
  tCrit: number;
  residuals: Array<{ x: number; y: number; yHat: number; residual: number }>;
}

export function linearRegressionDetailed(x: number[], y: number[]): LinearRegressionResult {
  const n = Math.min(x.length, y.length);
  if (n < 3) {
    throw new Error("Chiziqli regressiya uchun kamida 3 ta nuqta kerak");
  }
  const xs = x.slice(0, n);
  const ys = y.slice(0, n);
  const mx = mean(xs);
  const my = mean(ys);
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }
  const slope = sxx === 0 ? 0 : sxy / sxx;
  const intercept = my - slope * mx;
  const r = sxx * syy === 0 ? 0 : sxy / Math.sqrt(sxx * syy);
  const r2 = r * r;

  const residuals = xs.map((xi, i) => {
    const yHat = slope * xi + intercept;
    return { x: xi, y: ys[i], yHat, residual: ys[i] - yHat };
  });
  const sse = residuals.reduce((s, pt) => s + pt.residual * pt.residual, 0);
  const df = n - 2;
  const syx = Math.sqrt(sse / df);
  const seSlope = sxx > 0 ? syx / Math.sqrt(sxx) : 0;
  const seIntercept = sxx > 0 ? syx * Math.sqrt(1 / n + (mx * mx) / sxx) : 0;
  const tCrit = studentTInv(0.975, df);
  const ciSlope95: [number, number] = [slope - tCrit * seSlope, slope + tCrit * seSlope];
  const ciIntercept95: [number, number] = [
    intercept - tCrit * seIntercept,
    intercept + tCrit * seIntercept,
  ];
  const interceptIncludesZero = ciIntercept95[0] <= 0 && ciIntercept95[1] >= 0;

  return {
    n,
    slope,
    intercept,
    r,
    r2,
    syx,
    seSlope,
    seIntercept,
    ciSlope95,
    ciIntercept95,
    interceptIncludesZero,
    tCrit,
    residuals,
  };
}

export interface OneWayAnovaResult {
  groups: number;
  totalN: number;
  grandMean: number;
  dfBetween: number;
  dfWithin: number;
  ssBetween: number;
  ssWithin: number;
  msBetween: number;
  msWithin: number;
  fStat: number;
  fCrit95: number;
  nEff: number;
  sr: number;
  sB: number;
  sIP: number;
  rsdR: number;
  rsdIP: number;
}

export function oneWayAnova(groups: number[][]): OneWayAnovaResult {
  const clean = groups.map((g) => g.filter(Number.isFinite)).filter((g) => g.length >= 2);
  const k = clean.length;
  if (k < 2) {
    throw new Error("ANOVA uchun kamida 2 ta guruh (har birida >=2 o‘lchash) kerak");
  }
  const ns = clean.map((g) => g.length);
  const totalN = ns.reduce((a, b) => a + b, 0);
  const all = clean.flat();
  const grandMean = mean(all);

  let ssBetween = 0;
  let ssWithin = 0;
  for (const g of clean) {
    const gm = mean(g);
    ssBetween += g.length * (gm - grandMean) ** 2;
    for (const val of g) {
      ssWithin += (val - gm) ** 2;
    }
  }
  const dfBetween = k - 1;
  const dfWithin = totalN - k;
  const msBetween = ssBetween / dfBetween;
  const msWithin = ssWithin / dfWithin;
  const fStat = msWithin > 0 ? msBetween / msWithin : Infinity;
  const fCrit95 = fInv(0.95, dfBetween, dfWithin);

  // Effective group size n0 for balanced & unbalanced groups (ISO 5725)
  const sumN2 = ns.reduce((s, n) => s + n * n, 0);
  const nEff = (totalN - sumN2 / totalN) / (k - 1);

  const varR = msWithin;
  const varB = Math.max(0, (msBetween - msWithin) / nEff);
  const sr = Math.sqrt(varR);
  const sB = Math.sqrt(varB);
  const sIP = Math.sqrt(varR + varB);
  const rsdR = grandMean !== 0 ? (sr / Math.abs(grandMean)) * 100 : 0;
  const rsdIP = grandMean !== 0 ? (sIP / Math.abs(grandMean)) * 100 : 0;

  return {
    groups: k,
    totalN,
    grandMean,
    dfBetween,
    dfWithin,
    ssBetween,
    ssWithin,
    msBetween,
    msWithin,
    fStat,
    fCrit95,
    nEff,
    sr,
    sB,
    sIP,
    rsdR,
    rsdIP,
  };
}
