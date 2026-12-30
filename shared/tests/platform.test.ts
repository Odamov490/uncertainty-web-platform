import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FORMULA_PRESETS,
  calculateGum,
  evaluateEquipmentVerification,
  evaluateMethodVerification,
  evaluateProficiency,
  parseNum,
  parseNumberList,
  parseNumberRows,
  runMonteCarlo,
  uncertaintyBudget,
  type GumCalculationInput,
} from "../src/index";

const near = (a: number, b: number, tol: number) =>
  assert.ok(Math.abs(a - b) <= tol, `${a} !~ ${b} (±${tol})`);

describe("number parsing", () => {
  it("keeps decimal commas", () => {
    assert.deepEqual(parseNumberList("10,12; 10,08"), [10.12, 10.08]);
    assert.deepEqual(parseNumberList("10,12 10,08"), [10.12, 10.08]);
    assert.deepEqual(parseNumberList("10,12, 10,08"), [10.12, 10.08]);
    assert.deepEqual(parseNumberList("10,12"), [10.12]);
  });
  it("accepts comma as separator when unambiguous", () => {
    assert.deepEqual(parseNumberList("10.12, 10.08,10.1"), [10.12, 10.08, 10.1]);
    assert.deepEqual(parseNumberList("1,2,3"), [1, 2, 3]);
    assert.deepEqual(parseNumberRows("1\t0,101\n2\t0,198"), [[1, 0.101], [2, 0.198]]);
  });
});

const linear = (over: Partial<GumCalculationInput> = {}): GumCalculationInput => ({
  resultSymbol: "y",
  resultUnit: "",
  formula: "a+b",
  variables: ["a", "b"],
  meta: {
    a: { unit: "", U: 2, k: 2, mode: "abs" },
    b: { unit: "", U: 2, k: 2, mode: "abs" },
  },
  rows: [{ a: 10, b: 20 }],
  correlations: [],
  ...over,
});

describe("Monte Carlo (GUM-S1)", () => {
  it("agrees with GUM for a linear normal model", () => {
    const input = linear();
    const mc = runMonteCarlo(input, calculateGum(input));
    near(mc.mean, 30, 0.02);
    near(mc.sd!, Math.SQRT2, 0.02);
    near(mc.halfWidth, 1.96 * Math.SQRT2, 0.04);
  });
  it("samples a rectangular distribution for k = √3", () => {
    const input = linear({
      formula: "a",
      variables: ["a"],
      meta: { a: { unit: "", U: 1, k: 1.732, mode: "abs" } },
      rows: [{ a: 0 }],
    });
    const mc = runMonteCarlo(input, calculateGum(input));
    assert.equal(mc.distributions.a, "rectangular");
    near(mc.halfWidth, 0.95, 0.01);
  });
  it("uses t(n-1) for type A and reports infinite variance", () => {
    const input = linear({
      formula: "a",
      variables: ["a"],
      meta: { a: { unit: "", U: 0, k: 2, mode: "abs" } },
      rows: [{ a: 9 }, { a: 10 }, { a: 11 }],
    });
    const gum = calculateGum(input);
    const mc = runMonteCarlo(input, gum);
    assert.equal(mc.sd, null);
    near(mc.halfWidth / gum.uC, 4.303, 0.1);
    near(runMonteCarlo(input, gum, { typeA: "normal" }).halfWidth / gum.uC, 1.96, 0.03);
  });
  it("cancels fully anti-correlated inputs", () => {
    const input = linear({
      meta: { a: { unit: "", U: 0, k: 2, mode: "abs" }, b: { unit: "", U: 0, k: 2, mode: "abs" } },
      rows: [{ a: 1, b: 3 }, { a: 2, b: 2 }, { a: 3, b: 1 }],
      correlations: [{ v1: "a", v2: "b", auto: true }],
    });
    near(runMonteCarlo(input, calculateGum(input)).halfWidth, 0, 1e-9);
  });
  it("budget percentages add up to 100", () => {
    const p = FORMULA_PRESETS[0];
    const gum = calculateGum({
      ...linear(),
      formula: p.formula,
      variables: p.variables,
      meta: Object.fromEntries(
        p.variables.map((v) => [v, { ...p.meta[v], U: parseNum(p.meta[v].U), k: 2 }])
      ),
      rows: p.rows.map((r) => Object.fromEntries(p.variables.map((v) => [v, parseNum(r[v])]))),
    });
    near(uncertaintyBudget(gum).reduce((a, r) => a + r.percent, 0), 100, 1e-9);
  });
});

describe("record evaluation", () => {
  it("evaluates only blocks with data", () => {
    const r = evaluateMethodVerification({ repText: "10,1 10,2 10,1" }, { maxRsdPct: "5" });
    assert.ok(r.b1 && !r.b2 && !r.b3 && !r.b4 && !r.b5);
    assert.equal(r.conclusion, "MUVOFIQ");
  });
  it("is conditional without criteria, fails on a failed block, rejects empty input", () => {
    assert.equal(evaluateMethodVerification({ repText: "10 11 12" }, {}).conclusion, "SHARTLI");
    assert.equal(
      evaluateMethodVerification({ repText: "10 11 12" }, { maxRsdPct: "1" }).conclusion,
      "MUVOFIQ_EMAS"
    );
    assert.throws(() => evaluateMethodVerification({}, {}));
  });
  it("combines precision, bias and reference uncertainty (Nordtest)", () => {
    const r = evaluateMethodVerification(
      { repText: "101 103 102", muRef: "100", uRef: "1" },
      { maxRsdPct: "5", recMin: "90", recMax: "110", includeBiasSe: "1" }
    );
    const uRw = (1 / 102) * 100;
    near(r.b6!.uCPct, Math.sqrt(uRw ** 2 + 4 + 1 / 3 + 1), 1e-9);
  });
  it("rejects equipment points without MPE", () => {
    const pt = { nominal: "100", readings: "100,01 100,02", referenceU: "0", referenceK: "2", resolution: "0", mpe: "", mpeMode: "abs" as const };
    assert.throws(() => evaluateEquipmentVerification("MULTIPOINT", {}, { points: [pt] }));
    const ok = evaluateEquipmentVerification("MULTIPOINT", { rule: "SIMPLE" }, { points: [{ ...pt, mpe: "0,05" }] });
    assert.equal(ok.conclusion, "YAROQLI");
  });
  it("scores proficiency rounds and switches to z′", () => {
    const base = { xLab: "10.5", xRef: "10", uLab: "", uRef: "", sigmaPt: "0.2" };
    near(evaluateProficiency(base).z!, 2.5, 1e-9);
    assert.equal(evaluateProficiency(base).conclusion, "SHUBHALI");
    const prime = evaluateProficiency({ ...base, uRef: "0.3" });
    near(prime.zPrime!, 0.5 / 0.25, 1e-9);
    assert.equal(prime.conclusion, "QONIQARLI");
  });
});
