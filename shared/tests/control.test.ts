import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import vm from "node:vm";
import {
  type CorrelationPair,
  FORMULA_PRESETS,
  calculateGum,
  calculatePreset,
  compileSafeFormula,
  erfLegacy,
  evaluateMethodVerification,
  getGumCoverageK,
  normalCdf,
  parseNum,
  runControlSuite,
  validateFormula,
} from "../src/index";

const close = (a: number, b: number, tol: number, label: string) =>
  assert.ok(Math.abs(a - b) <= tol, `${label}: ${a} != ${b}`);

/** Runs calculate() of the original HTML calculator itself, with a stub DOM. */
function originalCalculator() {
  const html = readFileSync(join(__dirname, "../../frontend/public/kalkulyator.html"), "utf8");
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
  const fields: Record<string, string> = {};
  const stub: any = new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "length" ? 0 : k === "value" ? "" : k === "forEach" ? () => {} : stub),
    set: () => true,
    apply: () => stub,
  });
  const document = new Proxy({}, {
    get: (_t, k) => (k === "getElementById" ? (id: string) => (id in fields ? { value: fields[id] } : stub) : k === "querySelectorAll" ? () => [] : stub),
  });
  const ctx: any = vm.createContext({ document, console, setTimeout: () => 0, alert: (m: string) => { throw new Error(m); }, window: stub, navigator: stub, localStorage: stub });
  vm.runInContext(
    `${script}
    applyEquipmentToInputs = () => {}; renderLastCalculation = () => {};
    globalThis.run = (v, m, r, c) => { vars = v; meta = m; rowsData = r; correlations = c; lastCalcState = null; calculate(); return lastCalcState; };`,
    ctx
  );
  return (formula: string, v: string[], m: any, r: any, c: CorrelationPair[]) => {
    Object.assign(fields, { formulaInput: formula, resSymbol: "X", resUnit: "" });
    return ctx.run(v, m, r, c);
  };
}

describe("control suite", () => {
  for (const c of runControlSuite()) {
    it(`${c.group}: ${c.name}`, () => assert.ok(c.passed, `kutilgan ${c.expected}, olingan ${c.actual}`));
  }
});

describe("legacy mode equals the original HTML calculator", () => {
  const original = originalCalculator();
  const check = (label: string, formula: string, vars: string[], meta: any, rows: any[], corr: CorrelationPair[]) =>
    it(label, () => {
      const a = original(formula, vars, meta, rows, corr);
      const b = calculateGum({
        resultSymbol: "X",
        resultUnit: "",
        formula,
        variables: vars,
        meta: Object.fromEntries(vars.map((v) => [v, { ...meta[v], U: parseNum(meta[v].U), k: parseNum(meta[v].k) }])),
        rows: rows.map((r) => Object.fromEntries(vars.map((v) => [v, parseNum(r[v])]))),
        correlations: corr,
        calcMode: "legacy",
      });
      for (const [k, x, y] of [["y", a.y, b.y], ["uC", a.uC, b.uC], ["k", a.k, b.k], ["U", a.U, b.U]] as const) {
        close(y, x, Math.max(1e-12, Math.abs(x) * 1e-9), k);
      }
      if (Number.isFinite(a.veff)) close(b.veff, a.veff, Math.abs(a.veff) * 1e-9, "veff");
      else assert.equal(b.veff, a.veff);
    });
  for (const p of FORMULA_PRESETS) check(p.key, p.formula, p.variables, p.meta, p.rows, p.correlations);
  // Seeded pseudo-random data sets reach the interpolated parts of the k table.
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 40; i++) {
    const n = 1 + Math.floor(rnd() * 12);
    const meta = Object.fromEntries(["a", "b", "c"].map((v) => [v, { unit: "", U: (rnd() * 0.5).toFixed(3), k: "2", mode: rnd() > 0.5 ? "pct" : "abs" }]));
    const rows = Array.from({ length: n }, () => ({ a: (10 + rnd() * 0.3).toFixed(3), b: (5 + rnd() * 0.2).toFixed(3), c: (2 + rnd() * 0.1).toFixed(3) }));
    check(`tasodifiy to‘plam ${i + 1} (n=${n})`, "sqrt(a^2+b)/c", ["a", "b", "c"], meta, rows, rnd() > 0.5 ? [{ v1: "a", v2: "b" }] : []);
  }
});

describe("gum mode", () => {
  it("takes k from Student-t with truncated ν_eff and warns when ν_eff < 1", () => {
    const g = calculatePreset("gost15588", "gum");
    close(g.k, 13.968, 0.01, "k(ν=1, 95,45%)");
    close(g.uC, 0.3691172, 1e-6, "uC");
    assert.ok(g.warnings.some((w) => w.includes("Erkinlik darajasi")));
    assert.ok(g.warnings.some((w) => w.includes("avtomatik")));
    close(getGumCoverageK(9.9, 95), 2.262157, 1e-6, "ν=9.9 → 9");
    close(getGumCoverageK(Infinity, 95), 1.959964, 1e-6, "ν=∞");
    for (const v of [1, 3.5, 10, 50, 1e4, Infinity]) assert.ok(getGumCoverageK(v) >= 1.99999, `k(${v}) >= 2`);
  });

  it("matches the legacy k table at its integer nodes, showing it is a 95.45 % table", () => {
    for (const [v, k] of [[1, 13.97], [2, 4.53], [3, 3.31], [4, 2.87], [5, 2.65], [10, 2.28], [20, 2.13]]) close(getGumCoverageK(v), k, 0.006, `ν=${v}`);
  });

  it("uses a manual r, and 0 with a warning when r is missing", () => {
    const base = {
      resultSymbol: "X", resultUnit: "", formula: "a+b", variables: ["a", "b"],
      meta: { a: { unit: "", U: 0, k: 2, mode: "abs" as const }, b: { unit: "", U: 0, k: 2, mode: "abs" as const } },
      rows: [{ a: 1, b: 2 }, { a: 1.1, b: 2.3 }, { a: 1.3, b: 2.1 }],
    };
    const none = calculateGum({ ...base, correlations: [] });
    const missing = calculateGum({ ...base, correlations: [{ v1: "a", v2: "b" }] });
    const half = calculateGum({ ...base, correlations: [{ v1: "a", v2: "b", r: 0.5 }] });
    assert.equal(missing.uC, none.uC);
    assert.ok(missing.warnings.some((w) => w.includes("kiritilmagan")));
    close(half.uC ** 2 - none.uC ** 2, half.stats.a.uA * half.stats.b.uA, 1e-8, "2·r·ua·ub");
  });
});

describe("formula and statistics details", () => {
  it("handles decimal commas and argument separators", () => {
    const f = (e: string, s: Record<string, number>) => compileSafeFormula(e, Object.keys(s))(s);
    assert.equal(f("0,36*x", { x: 100 }), 36);
    assert.equal(f("min(x,5)", { x: 7 }), 5);
    assert.equal(f("max(sqrt(0,25)*x, 2)", { x: 10 }), 5);
    assert.equal(f("min(0,36; x)", { x: 1 }), 0.36);
    assert.equal(validateFormula("sqrt(x, 2)", ["x"]).ok, false);
    assert.equal(validateFormula("nthroot(x)", ["x"]).ok, false);
    assert.equal(validateFormula("x;2", ["x"]).ok, false);
  });

  it("normal CDF stays within 1e-6 of the approximation in the original calculator", () => {
    for (let z = -6; z <= 6; z += 0.01) close(normalCdf(z), 0.5 * (1 + erfLegacy(z / Math.SQRT2)), 1e-6, `Φ(${z})`);
  });

  it("B6 follows u_bias = √(bias² + u_ref²); the extra s/√n term is opt-in", () => {
    const blocks = { repText: "10,12; 10,08; 10,15; 10,11; 10,09; 10,14; 10,10; 10,13; 10,07; 10,12", muRef: "10", uRef: "0,02" };
    const plain = evaluateMethodVerification(blocks, {}).b6!;
    close(plain.uBiasPct, Math.hypot(1.11, 0.2), 1e-9, "u_bias");
    assert.ok(evaluateMethodVerification(blocks, { includeBiasSe: "1" }).b6!.uBiasPct > plain.uBiasPct);
  });
});
