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

function runPreset(key: string) {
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
  });
}

describe("safeFormula parser", () => {
  it("evaluates arithmetic, powers, constants and math functions", () => {
    const fn = compileSafeFormula("sqrt(a^2 + b^2) + pi*0 + nthroot(3, 8)", ["a", "b"]);
    assert.equal(fn({ a: 3, b: 4 }), 7);

    const fn2 = compileSafeFormula("F*1000/(l*b)", ["F", "l", "b"]);
    assert.equal(fn2({ F: 95, l: 50, b: 50 }), 38);

    const fn3 = compileSafeFormula("min(x, y) + max(x, y)", ["x", "y"]);
    assert.equal(fn3({ x: 3, y: 9 }), 12);
  });

  it("blocks forbidden identifiers and code injection attempts", () => {
    assert.equal(validateFormula("process.exit(1)", ["x"]).ok, false);
    assert.equal(validateFormula("constructor(1)", ["x"]).ok, false);
    assert.equal(validateFormula("eval('1+1')", ["x"]).ok, false);
    assert.equal(validateFormula("unknownFunc(x)", ["x"]).ok, false);
  });
});

describe("GUM engine — 4 HTML presets", () => {
  it("gost15588 preset matches expected mean, correlation r=-1, uC, k and ILAC decision", () => {
    const res = runPreset("gost15588");
    // Row results: 93.8*1000/2500=37.52, 94.5*1000/2499=37.8151..., 96.8*1000/2499=38.7354...
    assert.ok(Math.abs(res.y - 38.0235) < 0.01, `Unexpected y: ${res.y}`);
    assert.equal(res.correlationDetails.length, 1);
    assert.ok(Math.abs(res.correlationDetails[0].r - -1) < 1e-9, "l and b should have r = -1");
    assert.ok(res.uC > 0 && Number.isFinite(res.uC));
    assert.ok(res.k >= 1.65 && Number.isFinite(res.k));
    assert.ok(res.U > 0 && Math.abs(res.U - res.k * res.uC) < 1e-9);
    assert.equal(res.decision.status, "NOMUVOFIQ");
    assert.ok(res.decision.pFrom > 0 && res.decision.pFrom < 95);
    assert.ok(res.decision.pTo > 99);
  });

  it("density preset calculates ρ = m/V accurately", () => {
    const res = runPreset("density");
    assert.ok(Math.abs(res.y - 2.002) < 0.01, `Unexpected y: ${res.y}`);
    assert.equal(res.stats.m.n, 3);
    assert.equal(res.stats.V.n, 3);
    assert.ok(res.stats.m.ci > 0);
    assert.ok(res.stats.V.ci < 0);
    assert.ok(res.U > 0);
  });

  it("power preset calculates P = U*I accurately", () => {
    const res = runPreset("power");
    assert.ok(Math.abs(res.y - 334.2) < 1.0, `Unexpected y: ${res.y}`);
    assert.ok(Math.abs(res.stats.U.ci - 1.5167) < 0.01);
    assert.ok(Math.abs(res.stats.I.ci - 220.1) < 0.1);
    assert.ok(res.U > 0);
  });

  it("root_sum preset calculates c = sqrt(a^2 + b^2) accurately", () => {
    const res = runPreset("root_sum");
    assert.ok(Math.abs(res.y - 5.0) < 0.05, `Unexpected y: ${res.y}`);
    assert.ok(Math.abs(res.stats.a.ci - 0.6) < 0.01);
    assert.ok(Math.abs(res.stats.b.ci - 0.8) < 0.01);
    assert.ok(res.U > 0);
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
