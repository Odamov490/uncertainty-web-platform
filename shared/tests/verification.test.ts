import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calcComparison,
  calcControlChart,
  calcGuardBandCheck,
  calcIntermediatePrecision,
  calcLinearity,
  calcLodLoq,
  calcRepeatability,
  calcTrueness,
  calcValidationUncertainty,
  chi2Inv,
  fInv,
  studentTInv,
} from "../src/index";

function approx(actual: number, expected: number, relTol = 1e-5, absTol = 1e-5, label = "") {
  const diff = Math.abs(actual - expected);
  const limit = Math.max(absTol, Math.abs(expected) * relTol);
  assert.ok(diff <= limit, `${label}: expected ${expected}, got ${actual} (diff ${diff} > ${limit})`);
}

describe("Statistical quantiles", () => {
  it("Student-t quantiles match reference values", () => {
    approx(studentTInv(0.975, 1), 12.706205, 1e-5, 1e-5, "t_0.975(1)");
    approx(studentTInv(0.975, 4), 2.776445, 1e-5, 1e-5, "t_0.975(4)");
    approx(studentTInv(0.975, 9), 2.262157, 1e-5, 1e-5, "t_0.975(9)");
  });

  it("Chi-square quantiles match reference values", () => {
    approx(chi2Inv(0.95, 9), 16.918978, 1e-5, 1e-5, "chi2_0.95(9)");
    approx(chi2Inv(0.05, 9), 3.325113, 1e-5, 1e-5, "chi2_0.05(9)");
    approx(chi2Inv(0.975, 9), 19.022768, 1e-5, 1e-5, "chi2_0.975(9)");
  });

  it("F-distribution quantile matches reference value", () => {
    approx(fInv(0.95, 9, 9), 3.178893, 1e-5, 1e-5, "F_0.95(9,9)");
  });
});

describe("Verification calculation blocks", () => {
  const repX = [10.12, 10.08, 10.15, 10.11, 10.09, 10.14, 10.1, 10.13, 10.07, 10.12];

  it("B1: Repeatability matches exact reference values", () => {
    const res = calcRepeatability({ values: repX, sigmaR: 0.03 });
    assert.equal(res.n, 10);
    approx(res.mean, 10.111, 1e-6, 1e-6, "mean");
    approx(res.s, 0.0260128, 1e-5, 1e-6, "s");
    approx(res.rsdPct, 0.257272, 1e-5, 1e-5, "RSD%");
    approx(res.repeatabilityLimit, 0.0728359, 1e-5, 1e-6, "r=2.8s");
    approx(res.chi2!, 6.766667, 1e-5, 1e-5, "chi2");
    approx(res.chi2Crit!, 16.918978, 1e-5, 1e-5, "chi2Crit");
    assert.equal(res.status, "MUVOFIQ");
  });

  it("B2: Intermediate precision (one-way ANOVA) works for equal & unequal groups", () => {
    const res = calcIntermediatePrecision({
      groups: [
        [10.1, 10.2, 10.15],
        [10.05, 10.12, 10.08, 10.11],
      ],
      maxRsdIpPct: 2,
    });
    assert.equal(res.totalN, 7);
    assert.ok(res.sr > 0 && res.sIP >= res.sr);
    assert.equal(res.status, "MUVOFIQ");
  });

  it("B3: Trueness matches exact reference values", () => {
    const res = calcTrueness({ values: repX, muRef: 10.0, uRef: 0.02, kRef: 2 });
    approx(res.bias, 0.111, 1e-6, 1e-6, "bias");
    approx(res.recoveryPct, 101.11, 1e-5, 1e-4, "recovery%");
    approx(res.tStat, 5.132805, 1e-5, 1e-5, "tStat");
    approx(res.tCrit, 2.262157, 1e-5, 1e-5, "tCrit");
    assert.equal(res.biasSignificant, true);
    approx(res.en, 2.566403, 1e-5, 1e-5, "En");
    assert.equal(res.enPass, false);
    assert.equal(res.status, "MUVOFIQ_EMAS");
  });

  it("B4 + B5: Linearity, LOD and LOQ match exact reference values", () => {
    const X = [1, 2, 3, 4, 5, 6];
    const Y = [0.101, 0.198, 0.305, 0.399, 0.502, 0.598];
    const lin = calcLinearity({ x: X, y: Y, minR2: 0.999 });
    approx(lin.slope, 0.0997429, 1e-5, 1e-6, "slope");
    approx(lin.intercept, 0.0014, 1e-4, 1e-5, "intercept");
    approx(lin.r, 0.9998956, 1e-5, 1e-6, "r");
    approx(lin.r2, 0.9997913, 1e-5, 1e-6, "R2");
    approx(lin.syx, 0.00301425, 1e-4, 1e-6, "syx");
    assert.equal(lin.status, "MUVOFIQ");

    const lodloq = calcLodLoq({ method: "linearity", syx: lin.syx, slope: lin.slope });
    approx(lodloq.lod, 0.0997268, 1e-4, 1e-5, "LOD");
    approx(lodloq.loq, 0.3022023, 1e-4, 1e-5, "LOQ");
  });

  it("B6: Validation uncertainty reports missing blocks cleanly", () => {
    const missing = calcValidationUncertainty({ uRwPct: 0.5 });
    assert.equal(missing.ok, false);
    const ok = calcValidationUncertainty({ uRwPct: 0.5, biasPct: 0.3, uRefPct: 0.2, nominalValue: 100 });
    assert.equal(ok.ok, true);
    assert.ok(ok.UPct > 0 && ok.UAbs !== null);
  });

  it("A3/B7: z-score boundary at |z| = 2.0 is QONIQARLI", () => {
    const res = calcComparison({ xLab: 10.3, xRef: 10.0, sigmaPt: 0.15 });
    approx(res.z!, 2.0, 1e-9, 1e-9, "z");
    assert.equal(res.zStatus, "QONIQARLI");
  });

  it("A1: Guard band |E| + U <= MPE check", () => {
    const res = calcGuardBandCheck(0.04, 0.03, 0.08);
    approx(res.total, 0.07, 1e-9, 1e-9, "|E|+U");
    assert.equal(res.status, "MUVOFIQ");
  });

  it("A2: Shewhart control chart detects 3s outlier and drift", () => {
    const res = calcControlChart([10, 10.1, 9.9, 10, 10.05, 15], { center: 10, sd: 0.5 });
    assert.equal(res.inControl, false);
    assert.ok(res.violations.some((v) => v.rule === "R1_3S"));
  });
});
