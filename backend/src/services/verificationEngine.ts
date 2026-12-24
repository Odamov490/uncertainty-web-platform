import { getCoverageK, linearRegression, mean, stdev } from "../utils/mathStats";

export interface MethodVerificationInput {
  methodName: string;
  standardRef: string;
  unit: string;
  referenceValue: number;
  referenceUncertainty?: number;
  replicateMeasurements: number[];
  maxAllowedBias?: number;
  maxAllowedRsdPct?: number;
  maxAllowedEn?: number;
  blankMeasurements?: number[];
  calibrationPoints?: Array<{ x: number; y: number }>;
}

export interface InstrumentVerificationInput {
  instrumentName: string;
  serialNumber?: string;
  unit: string;
  nominalValue: number;
  indicatedMeasurements: number[];
  referenceValue: number;
  referenceExpandedU: number;
  referenceK?: number;
  resolution?: number;
  maxPermissibleError: number;
  requiredTurMin?: number;
}

export interface VerificationInput {
  method: MethodVerificationInput;
  instrument: InstrumentVerificationInput;
}

export function calculateVerification(input: VerificationInput) {
  const { method, instrument } = input;

  // 1. Metod verifikatsiyasi
  const mVals = method.replicateMeasurements.filter(Number.isFinite);
  if (mVals.length < 2) {
    throw new Error("Metod verifikatsiyasi uchun kamida 2 ta takroriy o‘lchash kerak.");
  }
  const mMean = mean(mVals);
  const mSd = stdev(mVals);
  const mRsdPct = mMean !== 0 ? (mSd / Math.abs(mMean)) * 100 : 0;
  const mUrep = mSd / Math.sqrt(mVals.length);
  const mBias = mMean - method.referenceValue;
  const mRecoveryPct =
    method.referenceValue !== 0 ? (mMean / method.referenceValue) * 100 : 0;
  const mRefU = Number(method.referenceUncertainty) || 0;
  const mUcomb = Math.sqrt(mUrep ** 2 + (mRefU / 2) ** 2);
  const mEn =
    mUcomb > 0 ? Math.abs(mBias) / (2 * mUcomb) : mBias === 0 ? 0 : Infinity;

  const maxBias = Number(method.maxAllowedBias) || Math.abs(method.referenceValue) * 0.05 || 1;
  const maxRsd = Number(method.maxAllowedRsdPct) || 5;
  const maxEn = Number(method.maxAllowedEn) || 1;

  // LOD / LOQ (ixtiyoriy)
  let lod: number | null = null;
  let loq: number | null = null;
  if (method.blankMeasurements && method.blankMeasurements.length >= 2) {
    const bSd = stdev(method.blankMeasurements);
    lod = 3.3 * bSd;
    loq = 10 * bSd;
  }

  // Linearity (ixtiyoriy)
  let linearity: { slope: number; intercept: number; r2: number; passed: boolean } | null = null;
  if (method.calibrationPoints && method.calibrationPoints.length >= 3) {
    const xs = method.calibrationPoints.map((p) => p.x);
    const ys = method.calibrationPoints.map((p) => p.y);
    const reg = linearRegression(xs, ys);
    linearity = {
      ...reg,
      passed: reg.r2 >= 0.995,
    };
  }

  const methodPassed =
    Math.abs(mBias) <= maxBias &&
    mRsdPct <= maxRsd &&
    mEn <= maxEn &&
    (linearity ? linearity.passed : true);

  // 2. Qurilma verifikatsiyasi
  const iVals = instrument.indicatedMeasurements.filter(Number.isFinite);
  if (iVals.length < 1) {
    throw new Error("Qurilma verifikatsiyasi uchun kamida 1 ta ko‘rsatkich kerak.");
  }
  const iMean = mean(iVals);
  const iSd = iVals.length >= 2 ? stdev(iVals) : 0;
  const uA = iVals.length >= 2 ? iSd / Math.sqrt(iVals.length) : 0;

  const res = Number(instrument.resolution) || 0;
  const uRes = res > 0 ? res / (2 * Math.sqrt(3)) : 0;
  const refK = Number(instrument.referenceK) > 0 ? Number(instrument.referenceK) : 2;
  const uRef = (Number(instrument.referenceExpandedU) || 0) / refK;

  const uInst = Math.sqrt(uA ** 2 + uRes ** 2 + uRef ** 2);
  const veffInst = iVals.length >= 2 && uA > 0 ? (uInst ** 4) / (uA ** 4 / (iVals.length - 1)) : Infinity;
  const kInst = getCoverageK(veffInst);
  const u95Inst = kInst * uInst;

  const instError = iMean - instrument.referenceValue;
  const enInst =
    Math.sqrt(u95Inst ** 2 + (Number(instrument.referenceExpandedU) || 0) ** 2) > 0
      ? Math.abs(instError) /
        Math.sqrt(u95Inst ** 2 + (Number(instrument.referenceExpandedU) || 0) ** 2)
      : 0;

  const mpe = Math.abs(Number(instrument.maxPermissibleError) || 0);
  const tur = u95Inst > 0 ? mpe / u95Inst : Infinity;
  const requiredTur = Number(instrument.requiredTurMin) || 4;

  const instPassed =
    (mpe > 0 ? Math.abs(instError) + u95Inst <= mpe : true) &&
    enInst <= 1 &&
    tur >= requiredTur;

  const overallPassed = methodPassed && instPassed;

  return {
    method: {
      methodName: method.methodName,
      standardRef: method.standardRef,
      unit: method.unit,
      n: mVals.length,
      mean: mMean,
      sd: mSd,
      rsdPct: mRsdPct,
      bias: mBias,
      recoveryPct: mRecoveryPct,
      uRep: mUrep,
      uComb: mUcomb,
      en: mEn,
      maxBias,
      maxRsd,
      maxEn,
      lod,
      loq,
      linearity,
      passed: methodPassed,
      status: methodPassed ? "TASDIQLANDI" : "RAD ETILDI",
    },
    instrument: {
      instrumentName: instrument.instrumentName,
      serialNumber: instrument.serialNumber || "",
      unit: instrument.unit,
      nominalValue: instrument.nominalValue,
      n: iVals.length,
      mean: iMean,
      sd: iSd,
      error: instError,
      uA,
      uRes,
      uRef,
      uInst,
      veff: veffInst,
      k: kInst,
      u95: u95Inst,
      en: enInst,
      mpe,
      tur,
      requiredTur,
      passed: instPassed,
      status: instPassed ? "YAROQLI" : "YAROQSIZ",
    },
    overall: {
      passed: overallPassed,
      status: overallPassed ? "VERIFIKATSIYA MUVOFAQ" : "VERIFIKATSIYA NOMUVOFIQ",
    },
  };
}
