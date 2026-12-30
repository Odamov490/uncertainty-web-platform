import { getGumCoverageK } from "./gumEngine";
import {
  chi2Inv,
  linearRegressionDetailed,
  mean,
  normalCdf,
  oneWayAnova,
  rsdPct,
  stdev,
  studentTInv,
} from "./stats";

export type DecisionRuleType = "SIMPLE" | "GUARD_BAND" | "ILAC_G8";

export interface MultipointInputPoint {
  nominal: number;
  readings: number[];
  referenceU: number;
  referenceK?: number;
  resolution?: number;
  mpe: number;
  mpeMode?: "abs" | "pct";
}

export interface MultipointResultPoint {
  nominal: number;
  n: number;
  mean: number;
  error: number;
  sd: number;
  uA: number;
  uRef: number;
  uRes: number;
  uC: number;
  veff: number;
  k: number;
  U: number;
  mpeAbs: number;
  probabilityWithinMpe: number | null;
  compliant: boolean;
  status: "MUVOFIQ" | "NOMUVOFIQ";
}

export function calcEquipmentMultipoint(
  points: MultipointInputPoint[],
  rule: DecisionRuleType = "GUARD_BAND"
) {
  if (!points.length) {
    throw new Error("Kamida bitta tekshiruv nuqtasini kiriting");
  }
  const results: MultipointResultPoint[] = points.map((pt) => {
    const vals = pt.readings.filter(Number.isFinite);
    if (!vals.length) {
      throw new Error(`Nominal ${pt.nominal} nuqtasi uchun o‘lchash qiymatlari kiritilmagan`);
    }
    const n = vals.length;
    const m = mean(vals);
    const sd = n >= 2 ? stdev(vals) : 0;
    const uA = n >= 2 ? sd / Math.sqrt(n) : 0;
    const refK = pt.referenceK && pt.referenceK > 0 ? pt.referenceK : 2;
    const uRef = (Number(pt.referenceU) || 0) / refK;
    const res = Number(pt.resolution) || 0;
    const uRes = res > 0 ? res / Math.sqrt(12) : 0;
    const uC = Math.sqrt(uA * uA + uRef * uRef + uRes * uRes);
    const veff = n >= 2 && uA > 0 ? uC ** 4 / (uA ** 4 / (n - 1)) : Number.POSITIVE_INFINITY;
    const k = getGumCoverageK(veff, 95.45);
    const U = k * uC;
    const error = m - pt.nominal;
    const mpeAbs =
      pt.mpeMode === "pct"
        ? (Math.abs(pt.nominal) * Math.abs(pt.mpe)) / 100
        : Math.abs(pt.mpe);

    let compliant = false;
    let probabilityWithinMpe: number | null = null;
    if (rule === "SIMPLE") {
      compliant = Math.abs(error) <= mpeAbs + 1e-12;
    } else if (rule === "GUARD_BAND") {
      compliant = Math.abs(error) + U <= mpeAbs + 1e-12;
    } else {
      const uEff = uC > 0 ? uC : U / 2;
      probabilityWithinMpe =
        uEff > 0
          ? (normalCdf((mpeAbs - error) / uEff) - normalCdf((-mpeAbs - error) / uEff)) * 100
          : Math.abs(error) <= mpeAbs
            ? 100
            : 0;
      compliant = probabilityWithinMpe >= 95;
    }

    return {
      nominal: pt.nominal,
      n,
      mean: m,
      error,
      sd,
      uA,
      uRef,
      uRes,
      uC,
      veff,
      k,
      U,
      mpeAbs,
      probabilityWithinMpe,
      compliant,
      status: compliant ? "MUVOFIQ" : "NOMUVOFIQ",
    };
  });

  const passedCount = results.filter((r) => r.compliant).length;
  const conclusion: "YAROQLI" | "YAROQSIZ" | "SHARTLI" =
    passedCount === results.length
      ? "YAROQLI"
      : passedCount === 0
        ? "YAROQSIZ"
        : "SHARTLI";

  const failedNominals = results.filter((r) => !r.compliant).map((r) => r.nominal);
  return { rule, points: results, passedCount, totalCount: results.length, failedNominals, conclusion };
}

export interface GuardBandCheckResult {
  absE: number;
  U: number;
  mpe: number;
  total: number;
  compliant: boolean;
  status: "MUVOFIQ" | "NOMUVOFIQ";
}

export function calcGuardBandCheck(E: number, U: number, mpe: number): GuardBandCheckResult {
  const absE = Math.abs(E);
  const absU = Math.abs(U);
  const absMpe = Math.abs(mpe);
  const total = absE + absU;
  const compliant = Math.round(total * 1e9) <= Math.round(absMpe * 1e9);
  return {
    absE,
    U: absU,
    mpe: absMpe,
    total,
    compliant,
    status: compliant ? "MUVOFIQ" : "NOMUVOFIQ",
  };
}

export interface ControlPointViolation {
  index: number;
  rule: string;
  message: string;
}

export const CONTROL_RULES = {
  R1_3S: "1 nuqta ±3s dan tashqarida",
  R2_2OF3_2S: "3 tadan 2 tasi bir tomonda ±2s dan tashqarida",
  R3_8_SIDE: "Ketma-ket 8 nuqta markaziy chiziqning bir tomonida (siljish)",
  R4_6_DRIFT: "Ketma-ket 6 nuqta monoton o‘sadi yoki kamayadi (dreyf)",
} as const;

export function calcControlChart(
  values: number[],
  options?: { center?: number; sd?: number; baselineCount?: number; rules?: string[] }
) {
  const clean = values.filter(Number.isFinite);
  if (clean.length < 2) {
    throw new Error("Nazorat kartasi uchun kamida 2 ta nuqta kerak");
  }
  const baseSlice =
    options?.baselineCount && options.baselineCount >= 2
      ? clean.slice(0, options.baselineCount)
      : clean;
  const center =
    typeof options?.center === "number" && Number.isFinite(options.center)
      ? options.center
      : mean(baseSlice);
  const sd =
    typeof options?.sd === "number" && Number.isFinite(options.sd) && options.sd > 0
      ? options.sd
      : stdev(baseSlice);

  const ucl2 = center + 2 * sd;
  const lcl2 = center - 2 * sd;
  const ucl3 = center + 3 * sd;
  const lcl3 = center - 3 * sd;

  const found: ControlPointViolation[] = [];

  for (let i = 0; i < clean.length; i++) {
    const v = clean[i];
    // Rule 1: 1 point beyond 3s
    if (Math.abs(v - center) > 3 * sd) {
      found.push({
        index: i,
        rule: "R1_3S",
        message: `${i + 1}-nuqta ±3s chegarasidan tashqarida`,
      });
    }
    // Rule 2: 2 of 3 consecutive points beyond 2s on the same side
    if (i >= 2) {
      const win = clean.slice(i - 2, i + 1);
      const above2 = win.filter((x) => x > ucl2).length;
      const below2 = win.filter((x) => x < lcl2).length;
      if (above2 >= 2 || below2 >= 2) {
        found.push({
          index: i,
          rule: "R2_2OF3_2S",
          message: `${i - 1}–${i + 1} nuqtalarda 3 tadan 2 tasi ±2s dan tashqarida`,
        });
      }
    }
    // Rule 3: 8 consecutive points on the same side of center (shift)
    if (i >= 7) {
      const win = clean.slice(i - 7, i + 1);
      if (win.every((x) => x > center) || win.every((x) => x < center)) {
        found.push({
          index: i,
          rule: "R3_8_SIDE",
          message: `${i - 6}–${i + 1} nuqtalar markaziy chiziqning bir tomonida (siljish)`,
        });
      }
    }
    // Rule 4: 6 consecutive monotone increasing or decreasing (drift)
    if (i >= 5) {
      const win = clean.slice(i - 5, i + 1);
      const inc = win.every((x, idx) => idx === 0 || x > win[idx - 1]);
      const dec = win.every((x, idx) => idx === 0 || x < win[idx - 1]);
      if (inc || dec) {
        found.push({
          index: i,
          rule: "R4_6_DRIFT",
          message: `${i - 4}–${i + 1} nuqtalar monoton ${inc ? "o‘sishda" : "kamayishda"} (dreyf)`,
        });
      }
    }
  }

  const violations = options?.rules ? found.filter((v) => options.rules!.includes(v.rule)) : found;
  return {
    center,
    sd,
    ucl2,
    lcl2,
    ucl3,
    lcl3,
    values: clean,
    violations,
    inControl: violations.length === 0,
  };
}

export function calcComparison(input: {
  xLab: number;
  xRef: number;
  uLab?: number;
  uRef?: number;
  sigmaPt?: number;
}) {
  let en: number | null = null;
  let enStatus: "QONIQARLI" | "QONIQARSIZ" | null = null;
  if (typeof input.uLab === "number" && typeof input.uRef === "number") {
    const denom = Math.sqrt(input.uLab ** 2 + input.uRef ** 2);
    en = denom > 0 ? (input.xLab - input.xRef) / denom : 0;
    const absEnRounded = Math.round(Math.abs(en) * 1e9) / 1e9;
    enStatus = absEnRounded <= 1 ? "QONIQARLI" : "QONIQARSIZ";
  }

  let z: number | null = null;
  let zStatus: "QONIQARLI" | "SHUBHALI" | "QONIQARSIZ" | null = null;
  if (typeof input.sigmaPt === "number" && input.sigmaPt > 0) {
    z = (input.xLab - input.xRef) / input.sigmaPt;
    const absZRounded = Math.round(Math.abs(z) * 1e9) / 1e9;
    if (absZRounded <= 2) zStatus = "QONIQARLI";
    else if (absZRounded < 3) zStatus = "SHUBHALI";
    else zStatus = "QONIQARSIZ";
  }

  return { en, enStatus, z, zStatus };
}

// B1: Repeatability
export function calcRepeatability(input: {
  values: number[];
  sigmaR?: number | null;
  maxRsdPct?: number | null;
}) {
  const vals = input.values.filter(Number.isFinite);
  if (vals.length < 2) throw new Error("Takrorlanuvchanlik uchun kamida 2 ta o‘lchash kerak");
  const n = vals.length;
  const m = mean(vals);
  const s = stdev(vals);
  const rsd = rsdPct(vals);
  const rLimit = 2.8 * s;

  let chi2: number | null = null;
  let chi2Crit: number | null = null;
  let chi2Pass: boolean | null = null;
  if (typeof input.sigmaR === "number" && input.sigmaR > 0) {
    chi2 = ((n - 1) * s * s) / (input.sigmaR * input.sigmaR);
    chi2Crit = chi2Inv(0.95, n - 1);
    chi2Pass = chi2 <= chi2Crit;
  }

  let rsdPass: boolean | null = null;
  if (typeof input.maxRsdPct === "number" && input.maxRsdPct > 0) {
    rsdPass = rsd <= input.maxRsdPct;
  }

  const compliant = (chi2Pass ?? true) && (rsdPass ?? true);
  return {
    n,
    mean: m,
    s,
    rsdPct: rsd,
    repeatabilityLimit: rLimit,
    chi2,
    chi2Crit,
    chi2Pass,
    rsdPass,
    compliant,
    status: compliant ? "MUVOFIQ" : "MUVOFIQ_EMAS",
    warning: n < 6 ? `O‘lchashlar soni n = ${n}: kamida 6 ta, tavsiya 10 ta` : null,
  };
}

// B2: Intermediate Precision (ANOVA)
export function calcIntermediatePrecision(input: {
  groups: number[][];
  maxRsdIpPct?: number | null;
}) {
  const anova = oneWayAnova(input.groups);
  const compliant =
    typeof input.maxRsdIpPct === "number" && input.maxRsdIpPct > 0
      ? anova.rsdIP <= input.maxRsdIpPct
      : true;
  return {
    ...anova,
    compliant,
    status: compliant ? "MUVOFIQ" : "MUVOFIQ_EMAS",
  };
}

// B3: Trueness / Bias
export function calcTrueness(input: {
  values: number[];
  muRef: number;
  uRef: number; // standard uncertainty u_ref
  kRef?: number;
  recoveryMin?: number | null;
  recoveryMax?: number | null;
}) {
  const vals = input.values.filter(Number.isFinite);
  if (vals.length < 2) throw new Error("To‘g‘rilik uchun kamida 2 ta o‘lchash kerak");
  const n = vals.length;
  const m = mean(vals);
  const s = stdev(vals);
  const bias = m - input.muRef;
  const recoveryPct = input.muRef !== 0 ? (m / input.muRef) * 100 : 0;
  const k = input.kRef && input.kRef > 0 ? input.kRef : 2;
  const uRef = Math.abs(input.uRef);
  const URef = k * uRef;
  const seComb = Math.sqrt((s * s) / n + uRef * uRef);
  const tStat = seComb > 0 ? Math.abs(bias) / seComb : 0;
  const tCrit = studentTInv(0.975, n - 1);
  const biasSignificant = tStat >= tCrit;
  const uLabExp = (k * s) / Math.sqrt(n);
  const enDenom = Math.sqrt(uLabExp * uLabExp + URef * URef);
  const en = enDenom > 0 ? bias / enDenom : 0;
  const enPass = Math.round(Math.abs(en) * 1e9) / 1e9 <= 1;

  const hasRecRange =
    typeof input.recoveryMin === "number" && typeof input.recoveryMax === "number";
  const recPass = hasRecRange
    ? recoveryPct >= (input.recoveryMin as number) &&
      recoveryPct <= (input.recoveryMax as number)
    : null;

  const compliant = hasRecRange ? Boolean(recPass) : enPass;
  return {
    n,
    mean: m,
    s,
    bias,
    recoveryPct,
    tStat,
    tCrit,
    biasSignificant,
    en,
    enPass,
    recPass,
    compliant,
    status: compliant ? "MUVOFIQ" : "MUVOFIQ_EMAS",
  };
}

// B4: Linearity & Working Range
export function calcLinearity(input: {
  x: number[];
  y: number[];
  minR2?: number | null;
  minR?: number | null;
}) {
  const reg = linearRegressionDetailed(input.x, input.y);
  const r2Pass =
    typeof input.minR2 === "number" ? reg.r2 >= input.minR2 : true;
  const rPass =
    typeof input.minR === "number" ? reg.r >= input.minR : true;
  const compliant = r2Pass && rPass;
  return {
    ...reg,
    r2Pass,
    rPass,
    compliant,
    status: compliant ? "MUVOFIQ" : "MUVOFIQ_EMAS",
    warning: reg.n < 5 ? `Nuqtalar soni ${reg.n}: chiziqlilik uchun kamida 5 ta kerak` : null,
  };
}

// B5: LOD & LOQ
export function calcLodLoq(input: {
  method: "linearity" | "blank";
  syx?: number;
  slope?: number;
  blankValues?: number[];
}) {
  if (input.method === "linearity") {
    const syx = Number(input.syx);
    const slope = Number(input.slope);
    if (!Number.isFinite(syx) || !Number.isFinite(slope) || slope === 0) {
      throw new Error("LOD/LOQ (chiziqlilik) uchun s_y/x va nolga teng bo‘lmagan qiyalik kerak");
    }
    return {
      method: "linearity" as const,
      lod: (3.3 * syx) / Math.abs(slope),
      loq: (10 * syx) / Math.abs(slope),
    };
  }
  const vals = (input.blankValues || []).filter(Number.isFinite);
  if (vals.length < 2) {
    throw new Error("Bo‘sh namuna usuli uchun kamida 2 ta (tavsiya >=7) o‘lchash kerak");
  }
  const m = mean(vals);
  const s = stdev(vals);
  return {
    method: "blank" as const,
    n: vals.length,
    meanBlank: m,
    sdBlank: s,
    lod: m + 3 * s,
    loq: m + 10 * s,
    warning: vals.length < 7 ? "Bo‘sh namuna o‘lchashlari 7 tadan kam (tavsiya n >= 7)" : null,
  };
}

// B6: Nordtest TR 537 / ISO 11352 Uncertainty from validation data
export function calcValidationUncertainty(input: {
  uRwPct?: number | null; // intermediate precision or repeatability RSD%
  biasPct?: number | null; // relative bias %
  biasSePct?: number | null; // optional s_bias/√n, % (ISO 11352, single reference material)
  uRefPct?: number | null; // relative reference uncertainty %
  nominalValue?: number | null;
  k?: number;
}) {
  const missing: string[] = [];
  if (typeof input.uRwPct !== "number" || !Number.isFinite(input.uRwPct)) {
    missing.push("B1/B2 (takrorlanuvchanlik yoki oraliq aniqlik RSD%)");
  }
  if (typeof input.biasPct !== "number" || !Number.isFinite(input.biasPct)) {
    missing.push("B3 (siljish / bias%)");
  }
  if (typeof input.uRefPct !== "number" || !Number.isFinite(input.uRefPct)) {
    missing.push("B3 (etalon noaniqligi u_ref%)");
  }
  if (missing.length) {
    return { ok: false as const, missing };
  }

  const uRw = input.uRwPct as number;
  const uBias = Math.sqrt(
    (input.biasPct as number) ** 2 + (input.biasSePct ?? 0) ** 2 + (input.uRefPct as number) ** 2
  );
  const uCPct = Math.sqrt(uRw * uRw + uBias * uBias);
  const k = input.k && input.k > 0 ? input.k : 2;
  const UPct = k * uCPct;
  const hasNominal = typeof input.nominalValue === "number" && Number.isFinite(input.nominalValue);
  return {
    ok: true as const,
    uRwPct: uRw,
    uBiasPct: uBias,
    uCPct,
    k,
    UPct,
    uCAbs: hasNominal ? (Math.abs(input.nominalValue as number) * uCPct) / 100 : null,
    UAbs: hasNominal ? (Math.abs(input.nominalValue as number) * UPct) / 100 : null,
  };
}
