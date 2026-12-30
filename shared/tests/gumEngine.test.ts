import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FORMULA_PRESETS,
  calculateGum,
  compileSafeFormula,
  parseNum,
  sortExecutors,
  validateFormula,
} from "../src/index";

function approx(actual: number, expected: number, relTol = 1e-5, absTol = 1e-6, label = "") {
  const diff = Math.abs(actual - expected);
  const limit = Math.max(absTol, Math.abs(expected) * relTol);
  assert.ok(diff <= limit, `${label}: expected ${expected}, got ${actual} (diff ${diff} > ${limit})`);
}

function runPreset(key: string, calcMode: "legacy" | "gum" = "legacy", coverageMethod?: "table_g1") {
  const preset = FORMULA_PRESETS.find((p) => p.key === key);
  assert.ok(preset, `Preset ${key} must exist`);
  const metaNumeric: Record<string, { unit: string; U: number; k: number; mode: "abs" | "pct" }> = {};
  for (const v of preset.variables) {
    const m = preset.meta[v];
    metaNumeric[v] = {
      unit: m.unit,
      U: parseNum(m.U) || 0,
      k: parseNum(m.k) || 2,
      mode: m.mode,
    };
  }
  const rowsNumeric = preset.rows.map((r) => {
    const out: Record<string, number> = {};
    for (const v of preset.variables) {
      out[v] = parseNum(r[v]);
    }
    return out;
  });

  return calculateGum({
    resultSymbol: preset.resultSymbol,
    resultUnit: preset.resultUnit,
    formula: preset.formula,
    variables: preset.variables,
    meta: metaNumeric,
    rows: rowsNumeric,
    correlations: preset.correlations,
    normMin: preset.normMin ? parseNum(preset.normMin) : null,
    normMax: preset.normMax ? parseNum(preset.normMax) : null,
    precisionMode: "auto",
    calcMode,
    coverageMethod,
  });
}

describe("safeFormula parser", () => {
  it("evaluates arithmetic, powers, decimal commas outside calls, and multi-arg functions", () => {
    const fn = compileSafeFormula("sqrt(a^2 + b^2) + nthroot(3, 8)", ["a", "b"]);
    assert.equal(fn({ a: 3, b: 4 }), 7);

    const fnDec = compileSafeFormula("x * 0,5 + 1,25", ["x"]);
    assert.equal(fnDec({ x: 2 }), 2.25);

    const fnMinMax = compileSafeFormula("min(x, y) + max(x, y)", ["x", "y"]);
    assert.equal(fnMinMax({ x: 3, y: 9 }), 12);

    const fnGost = compileSafeFormula("F*1000/(l*b)", ["F", "l", "b"]);
    assert.equal(fnGost({ F: 95, l: 50, b: 50 }), 38);
  });

  it("blocks forbidden identifiers, empty formulas, and overly long formulas", () => {
    assert.equal(validateFormula("", ["x"]).ok, false);
    assert.equal(validateFormula("process.exit(1)", ["x"]).ok, false);
    assert.equal(validateFormula("constructor(1)", ["x"]).ok, false);
    assert.equal(validateFormula("eval('1+1')", ["x"]).ok, false);
    assert.equal(validateFormula("unknownFunc(x)", ["x"]).ok, false);
    assert.equal(validateFormula("x+".repeat(300) + "x", ["x"]).ok, false);
  });
});

describe("GUM engine — control values", () => {
  it("gost15588 LEGACY mode matches exact control values", () => {
    const res = runPreset("gost15588", "legacy");
    approx(res.y, 38.0235401, 1e-6, 1e-6, "y");
    approx(res.uC, 0.3691172, 1e-6, 1e-6, "uC");
    approx(res.veff, 0.4057462, 1e-6, 1e-6, "veff");
    approx(res.k, 1.65, 1e-6, 1e-6, "k");
    approx(res.U, 0.6090433, 1e-6, 1e-6, "U");
    approx(res.correlationDetails[0].r, -1.0, 1e-6, 1e-6, "r(l,b)");

    approx(res.stats.F.mean, 95.033333, 1e-6, 1e-5, "F.mean");
    approx(res.stats.F.uA, 0.906152, 1e-5, 1e-5, "F.uA");
    approx(res.stats.F.uB, 0.171060, 1e-5, 1e-5, "F.uB");
    approx(res.stats.F.ui, 0.922157, 1e-5, 1e-5, "F.ui");
    approx(res.stats.F.ci, 0.4, 1e-4, 1e-4, "F.ci");

    approx(res.stats.l.mean, 50, 1e-6, 1e-6, "l.mean");
    approx(res.stats.l.uA, 0.577350, 1e-5, 1e-5, "l.uA");
    approx(res.stats.l.uB, 0.015, 1e-5, 1e-5, "l.uB");
    approx(res.stats.l.ui, 0.577545, 1e-5, 1e-5, "l.ui");
    approx(res.stats.l.ci, -0.760267, 1e-4, 1e-4, "l.ci");

    approx(res.stats.b.mean, 50, 1e-6, 1e-6, "b.mean");
    approx(res.stats.b.uA, 0.577350, 1e-5, 1e-5, "b.uA");
    approx(res.stats.b.uB, 0.010, 1e-5, 1e-5, "b.uB");
    approx(res.stats.b.ui, 0.577437, 1e-5, 1e-5, "b.ui");
    approx(res.stats.b.ci, -0.760267, 1e-4, 1e-4, "b.ci");

    approx(res.decision.pFrom, 52.5425, 1e-4, 1e-3, "P_dan");
    approx(res.decision.pTo, 100, 1e-4, 1e-3, "P_gacha");
    assert.equal(res.decision.status, "NOMUVOFIQ");
  });

  it("gost15588 Table G.1 normal and rectangular coverage factors work accurately", () => {
    const resNormal9545 = runPreset("gost15588", "gum", "table_g1");
    assert.equal(resNormal9545.k, 2);
    approx(resNormal9545.U, 2 * resNormal9545.uC, 1e-6, 1e-6, "U normal 95.45%");
    assert.ok(
      resNormal9545.warnings.some((w) => w.toLowerCase().includes("erkinlik darajasi")),
      "Should warn about low veff < 1"
    );

    const p = FORMULA_PRESETS[0];
    const metaNumeric = Object.fromEntries(
      p.variables.map((v) => [
        v,
        {
          unit: p.meta[v].unit,
          U: parseNum(p.meta[v].U) || 0,
          k: parseNum(p.meta[v].k) || 2,
          mode: p.meta[v].mode,
        },
      ])
    );
    const rowsNumeric = p.rows.map((r) =>
      Object.fromEntries(p.variables.map((v) => [v, parseNum(r[v])]))
    );
    const resRect95 = calculateGum({
      resultSymbol: p.resultSymbol,
      resultUnit: p.resultUnit,
      formula: p.formula,
      variables: p.variables,
      meta: metaNumeric,
      rows: rowsNumeric,
      correlations: p.correlations,
      normMin: parseNum(p.normMin),
      normMax: parseNum(p.normMax),
      coverageMethod: "table_g1",
      coverageDistribution: "rectangular",
      coverageProbability: 95,
    });
    assert.equal(resRect95.k, 1.65);
    approx(resRect95.U, 0.6090433, 1e-6, 1e-6, "U rectangular 95%");
  });

  it("density, power, and root_sum presets succeed", () => {
    const d = runPreset("density", "legacy");
    approx(d.y, 2.002, 1e-2, 1e-2, "density");
    const p = runPreset("power", "legacy");
    approx(p.y, 334.2, 1e-2, 1, "power");
    const r = runPreset("root_sum", "legacy");
    approx(r.y, 5.0, 1e-2, 0.05, "root_sum");
  });

  it("handles n=1 and uC=0 edge cases", () => {
    const res = calculateGum({
      resultSymbol: "Y",
      resultUnit: "m",
      formula: "x",
      variables: ["x"],
      meta: { x: { unit: "m", U: 0, k: 2, mode: "abs" } },
      rows: [{ x: 10 }],
      correlations: [],
      normMin: 5,
      normMax: 15,
      calcMode: "gum",
    });
    assert.equal(res.y, 10);
    assert.equal(res.uC, 0);
    assert.equal(res.U, 0);
    assert.equal(res.decision.pFrom, 100);
    assert.equal(res.decision.pTo, 100);
    assert.equal(res.decision.status, "MUVOFIQ");
    assert.ok(res.warnings.length >= 1);
  });

  it("sorts executors by category rank", () => {
    const sorted = sortExecutors([
      { cat: "2-toifali muhandis", name: "Valiev B." },
      { cat: "Laboratoriya mudiri", name: "Aliyev A." },
      { cat: "Yetakchi mutaxassis", name: "Karimov S." },
    ]);
    assert.equal(sorted[0].cat, "Laboratoriya mudiri");
    assert.equal(sorted[1].cat, "Yetakchi mutaxassis");
    assert.equal(sorted[2].cat, "2-toifali muhandis");
  });
});
