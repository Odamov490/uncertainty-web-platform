import { parseNum } from "./gumEngine";
import { parseNumberList, parseNumberRows } from "./parsing";
import {
  DecisionRuleType,
  calcComparison,
  calcEquipmentMultipoint,
  calcIntermediatePrecision,
  calcLinearity,
  calcLodLoq,
  calcRepeatability,
  calcTrueness,
  calcValidationUncertainty,
} from "./verification";

const optional = (s: unknown): number | null => {
  const n = parseNum(s);
  return Number.isFinite(n) ? n : null;
};

export interface EquipmentPointInput {
  nominal: string;
  readings: string;
  referenceU: string;
  referenceK: string;
  resolution: string;
  mpe: string;
  mpeMode: "abs" | "pct";
}

export interface ComparisonInput {
  xLab: string;
  xRef: string;
  uLab: string;
  uRef: string;
  sigmaPt: string;
}

export type EquipmentConclusion = "YAROQLI" | "YAROQSIZ" | "SHARTLI";
export type MethodConclusion = "MUVOFIQ" | "MUVOFIQ_EMAS" | "SHARTLI";

export function evaluateComparison(c: Partial<ComparisonInput>) {
  const xLab = optional(c.xLab);
  const xRef = optional(c.xRef);
  if (xLab === null || xRef === null) throw new Error("x_lab va x_ref qiymatlarini kiriting");
  const res = calcComparison({
    xLab,
    xRef,
    uLab: optional(c.uLab) ?? undefined,
    uRef: optional(c.uRef) ?? undefined,
    sigmaPt: optional(c.sigmaPt) ?? undefined,
  });
  if (res.en === null && res.z === null) {
    throw new Error("Baholash uchun U_lab va U_ref (En) yoki sigma_pt (z) kiritilishi kerak");
  }
  return res;
}

export function evaluateEquipmentVerification(
  type: "MULTIPOINT" | "COMPARISON",
  criteria: { rule?: DecisionRuleType },
  data: { points?: EquipmentPointInput[]; comp?: ComparisonInput }
): { result: any; conclusion: EquipmentConclusion } {
  if (type === "COMPARISON") {
    const result = evaluateComparison(data.comp || {});
    const statuses = [result.enStatus, result.zStatus];
    const conclusion = statuses.includes("QONIQARSIZ")
      ? "YAROQSIZ"
      : statuses.includes("SHUBHALI")
        ? "SHARTLI"
        : "YAROQLI";
    return { result, conclusion };
  }
  const points = (data.points || []).map((p, i) => {
    const nominal = optional(p.nominal);
    const mpe = optional(p.mpe);
    if (nominal === null) throw new Error(`${i + 1}-nuqta: nominal qiymat kiritilmagan`);
    if (mpe === null || mpe <= 0) {
      throw new Error(`${i + 1}-nuqta: ruxsat etilgan xatolik (MPE) 0 dan katta bo‘lishi kerak`);
    }
    return {
      nominal,
      readings: parseNumberList(p.readings),
      referenceU: optional(p.referenceU) ?? 0,
      referenceK: optional(p.referenceK) ?? 2,
      resolution: optional(p.resolution) ?? 0,
      mpe,
      mpeMode: p.mpeMode,
    };
  });
  const result = calcEquipmentMultipoint(points, criteria.rule || "GUARD_BAND");
  return { result, conclusion: result.conclusion };
}

export interface MethodBlocksInput {
  repText?: string;
  groupsText?: string;
  trueText?: string;
  muRef?: string;
  uRef?: string;
  calText?: string;
  blankText?: string;
  /** Proficiency test record used as block B7. */
  proficiencyTestId?: string;
}

/** Result of a linked proficiency test, looked up by the caller. */
export interface LinkedProficiency {
  number: string;
  z: number | null;
  en: number | null;
  conclusion: ProficiencyConclusion;
}

export interface MethodCriteriaInput {
  sigmaR?: string;
  maxRsdPct?: string;
  maxRsdIpPct?: string;
  recMin?: string;
  recMax?: string;
  minR2?: string;
  maxLoq?: string;
  maxUPct?: string;
  /** "1" adds s/√n of the reference measurements to u_bias (ISO 11352); off by default. */
  includeBiasSe?: string;
}

export interface MethodEvaluation {
  b1: ReturnType<typeof calcRepeatability> | null;
  b2: ReturnType<typeof calcIntermediatePrecision> | null;
  b3: ReturnType<typeof calcTrueness> | null;
  b4: ReturnType<typeof calcLinearity> | null;
  b5: (ReturnType<typeof calcLodLoq> & { compliant: boolean | null }) | null;
  b6: (Extract<ReturnType<typeof calcValidationUncertainty>, { ok: true }> & {
    compliant: boolean | null;
  }) | null;
  b7: LinkedProficiency | null;
  noCriteria: string[];
  /** What is missing for B6, when it could not be calculated. */
  b6Missing: string[];
  conclusion: MethodConclusion;
}

/** Only blocks that have data are evaluated; blocks without criteria make the conclusion conditional. */
export function evaluateMethodVerification(
  blocks: MethodBlocksInput,
  criteria: MethodCriteriaInput,
  b7: LinkedProficiency | null = null
): MethodEvaluation {
  const repVals = parseNumberList(blocks.repText);
  const maxRsd = optional(criteria.maxRsdPct);
  const sigmaR = optional(criteria.sigmaR);
  const b1 = repVals.length ? calcRepeatability({ values: repVals, sigmaR, maxRsdPct: maxRsd }) : null;

  const groups = parseNumberRows(blocks.groupsText);
  if (groups.length === 1 || groups.some((g) => g.length < 2)) {
    throw new Error("B2: kamida 2 ta guruh va har bir guruhda kamida 2 ta o‘lchash kerak");
  }
  const maxIp = optional(criteria.maxRsdIpPct) ?? maxRsd;
  const b2 = groups.length ? calcIntermediatePrecision({ groups, maxRsdIpPct: maxIp }) : null;

  const muRef = optional(blocks.muRef);
  const uRef = optional(blocks.uRef);
  const trueVals = parseNumberList(blocks.trueText);
  const b3Vals = trueVals.length ? trueVals : repVals;
  if (muRef !== null && !b3Vals.length) {
    throw new Error("B3: to‘g‘rilik uchun o‘lchash natijalarini kiriting");
  }
  const b3 =
    muRef !== null
      ? calcTrueness({
          values: b3Vals,
          muRef,
          uRef: uRef ?? 0,
          kRef: 2,
          recoveryMin: optional(criteria.recMin),
          recoveryMax: optional(criteria.recMax),
        })
      : null;

  const calPairs = parseNumberRows(blocks.calText);
  if (calPairs.length && (calPairs.length < 3 || calPairs.some((p) => p.length !== 2))) {
    throw new Error("B4: kamida 3 qator va har qatorda aynan 2 ta son (X va Y) bo‘lishi kerak");
  }
  const minR2 = optional(criteria.minR2);
  const b4 = calPairs.length
    ? calcLinearity({ x: calPairs.map((p) => p[0]), y: calPairs.map((p) => p[1]), minR2 })
    : null;

  const blanks = parseNumberList(blocks.blankText);
  const lod = blanks.length
    ? calcLodLoq({ method: "blank", blankValues: blanks })
    : b4
      ? calcLodLoq({ method: "linearity", syx: b4.syx, slope: b4.slope })
      : null;
  const maxLoq = optional(criteria.maxLoq);
  const b5 = lod ? { ...lod, compliant: maxLoq !== null ? lod.loq <= maxLoq : null } : null;

  let b6: MethodEvaluation["b6"] = null;
  if (b3 && muRef !== null && muRef !== 0 && uRef !== null && (b1 || b2)) {
    const r = calcValidationUncertainty({
      uRwPct: b2 ? b2.rsdIP : b1!.rsdPct,
      biasPct: (Math.abs(b3.bias) / Math.abs(muRef)) * 100,
      biasSePct:
        criteria.includeBiasSe === "1" ? (b3.s / Math.sqrt(b3.n) / Math.abs(muRef)) * 100 : null,
      uRefPct: (Math.abs(uRef) / Math.abs(muRef)) * 100,
      nominalValue: muRef,
      k: 2,
    });
    const maxU = optional(criteria.maxUPct);
    if (r.ok) b6 = { ...r, compliant: maxU !== null ? r.UPct <= maxU : null };
  }

  const b6Missing: string[] = [];
  if (!b6) {
    if (!b1 && !b2) b6Missing.push("B1 yoki B2 (u_Rw uchun)");
    if (!b3) b6Missing.push("B3: sertifikatlangan qiymat (siljish uchun)");
    else if (muRef === 0) b6Missing.push("noldan farqli sertifikatlangan qiymat");
    if (uRef === null) b6Missing.push("u_ref");
  }

  if (!b1 && !b2 && !b3 && !b4 && !b5 && !b7) {
    throw new Error("Kamida bitta blok (B1–B5, B7) uchun ma’lumot kiriting");
  }

  const noCriteria: string[] = [];
  if (b1 && b1.chi2Pass === null && b1.rsdPass === null) noCriteria.push("B1");
  if (b2 && maxIp === null) noCriteria.push("B2");
  if (b4 && minR2 === null) noCriteria.push("B4");
  const failed =
    [b1, b2, b3, b4].some((b) => b && !b.compliant) ||
    b5?.compliant === false ||
    b6?.compliant === false ||
    b7?.conclusion === "QONIQARSIZ";
  return {
    b1,
    b2,
    b3,
    b4,
    b5,
    b6,
    b7,
    noCriteria,
    b6Missing,
    conclusion: failed ? "MUVOFIQ_EMAS" : noCriteria.length || b7?.conclusion === "SHUBHALI" ? "SHARTLI" : "MUVOFIQ",
  };
}

export type ProficiencyConclusion = "QONIQARLI" | "SHUBHALI" | "QONIQARSIZ";

/** ISO 13528 performance scores for a proficiency testing round (U values are expanded, k = 2). */
export function evaluateProficiency(c: ComparisonInput) {
  const base = evaluateComparison(c);
  const d = parseNum(c.xLab) - parseNum(c.xRef);
  const sigma = optional(c.sigmaPt);
  const uX = (optional(c.uRef) ?? 0) / 2;
  const assignedUncertaintyHigh = sigma !== null && sigma > 0 && uX > 0.3 * sigma;
  const zPrime = assignedUncertaintyHigh ? d / Math.sqrt(sigma! ** 2 + uX ** 2) : null;
  const zUsed = zPrime ?? base.z;
  let conclusion: ProficiencyConclusion = "QONIQARLI";
  if (zUsed !== null) {
    const a = Math.round(Math.abs(zUsed) * 1e9) / 1e9;
    conclusion = a >= 3 ? "QONIQARSIZ" : a > 2 ? "SHUBHALI" : "QONIQARLI";
  }
  if (base.enStatus === "QONIQARSIZ") conclusion = "QONIQARSIZ";
  const xRef = parseNum(c.xRef);
  return {
    d,
    dPct: xRef !== 0 ? (d / Math.abs(xRef)) * 100 : null,
    en: base.en,
    z: base.z,
    zPrime,
    conclusion,
  };
}
