import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calcBudget, calcControlChart, daysLeft, dueState } from "../src/index";

const now = new Date("2026-06-15T18:00:00Z");
describe("due dates", () => {
  it("counts whole days and keeps the last day valid", () => {
    assert.equal(daysLeft("2026-06-15", now), 0);
    assert.equal(dueState(["2026-06-15"], [30, 7], now), "DUE_SOON");
    assert.equal(dueState(["2026-06-14"], [30, 7], now), "EXPIRED");
    assert.equal(dueState(["2026-07-15"], [30, 7], now), "DUE_SOON");
    assert.equal(dueState(["2026-07-16"], [30, 7], now), "ACTIVE");
  });
  it("uses the nearest date and ignores missing ones", () => {
    assert.equal(dueState([null, undefined], [30], now), "ACTIVE");
    assert.equal(dueState(["2027-01-01", null, "2026-06-01"], [30], now), "EXPIRED");
  });
});

describe("uncertainty budget", () => {
  const s = { name: "a", divisor: "", sensitivity: "" };
  it("divides by the distribution and combines in quadrature", () => {
    const b = calcBudget([
      { ...s, distribution: "standard", value: "0,3" },
      { ...s, distribution: "normal", value: "0,8" },
      { ...s, distribution: "rectangular", value: "0" },
    ]);
    assert.ok(Math.abs(b.uc - 0.5) < 1e-12);
    assert.ok(Math.abs(b.U - 1) < 1e-12);
    assert.ok(Math.abs(b.rows[1].sharePct - 64) < 1e-9);
  });
  it("rejects empty and invalid sources", () => {
    assert.throws(() => calcBudget([]));
    assert.throws(() => calcBudget([{ ...s, distribution: "normal", value: "abc" }]), /1-manba/);
  });
});

describe("control chart rules", () => {
  const values = [10, 10, 10, 10, 10, 10.1, 10.2, 10.3, 10.4, 10.5];
  it("reports only the selected rules", () => {
    const o = { center: 10, sd: 0.1 };
    const all = calcControlChart(values, o).violations.map((v) => v.rule);
    assert.ok(all.includes("R1_3S") && all.includes("R4_6_DRIFT"));
    const only = calcControlChart(values, { ...o, rules: ["R4_6_DRIFT"] }).violations;
    assert.ok(only.length && only.every((v) => v.rule === "R4_6_DRIFT"));
  });
});
