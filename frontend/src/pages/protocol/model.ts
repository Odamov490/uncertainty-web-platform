import { type CorrelationPair, type EquipmentItem, type Executor, type GumCalculationInput, type GumCalculationResult, type VariableMetaInput, parseNum } from "@shared/index";
import { t } from "../../i18n/uz";
import { num } from "../../lib/format";

/** Editable part of a protocol; exactly what is sent to the server. */
export interface Doc {
  date: string; product: string; normStd: string; methodStd: string; templateId: string; normDocumentId: string; methodDocumentId: string;
  resultSymbol: string; resultUnit: string; formula: string; variables: string[]; meta: Record<string, VariableMetaInput>; equipment: EquipmentItem[];
  rows: Array<Record<string, string>>; correlations: CorrelationPair[]; executors: Executor[]; normMin: string; normMax: string; precisionMode: string;
  calcMode: string; coverageMethod: string; coverageDistribution: string; coverageProbability: number;
}
export const blankMeta: VariableMetaInput = { unit: "", U: "0", k: "2", mode: "abs" };
export const blankRow = (variables: string[]) => Object.fromEntries(variables.map((v) => [v, ""]));

export function toDoc(p: any): Doc {
  const variables: string[] = p.variables;
  return {
    date: p.date, product: p.product, normStd: p.normStd, methodStd: p.methodStd, templateId: p.templateId ?? "", normDocumentId: p.normDocumentId ?? "", methodDocumentId: p.methodDocumentId ?? "",
    resultSymbol: p.resultSymbol, resultUnit: p.resultUnit, formula: p.formula, variables, equipment: p.equipment, correlations: p.correlations,
    meta: Object.fromEntries(variables.map((v) => [v, { ...blankMeta, ...p.meta[v] }])),
    rows: p.rows.length ? p.rows : [blankRow(variables)],
    executors: p.executors.map((e: any) => ({ cat: e.cat, name: e.name })),
    normMin: p.normMin, normMax: p.normMax, precisionMode: p.precisionMode || "auto",
    calcMode: p.calcMode, coverageMethod: p.coverageMethod, coverageDistribution: p.coverageDistribution, coverageProbability: p.coverageProbability,
  };
}

/** Columns of a removed quantity stay in the page until it is closed, but are not stored. */
export const toPayload = (d: Doc) => ({ ...d, rows: d.rows.map((r) => Object.fromEntries(d.variables.map((v) => [v, r[v] ?? ""]))), meta: Object.fromEntries(d.variables.map((v) => [v, d.meta[v] ?? blankMeta])) });

export function toInput(d: Doc): GumCalculationInput {
  const limit = (s: string) => (Number.isFinite(parseNum(s)) ? parseNum(s) : null);
  return {
    resultSymbol: d.resultSymbol || "X", resultUnit: d.resultUnit, formula: d.formula, variables: d.variables, correlations: d.correlations,
    meta: Object.fromEntries(d.variables.map((v) => {
      const m = d.meta[v] ?? blankMeta;
      return [v, { unit: m.unit, U: parseNum(m.U) || 0, k: parseNum(m.k) || 2, mode: m.mode }];
    })),
    rows: d.rows.map((r) => Object.fromEntries(d.variables.map((v) => [v, parseNum(r[v])]))),
    normMin: limit(d.normMin), normMax: limit(d.normMax), precisionMode: d.precisionMode === "auto" ? "auto" : Number(d.precisionMode),
    calcMode: d.calcMode as "gum", coverageMethod: d.coverageMethod as "student_t", coverageDistribution: d.coverageDistribution as "normal", coverageProbability: d.coverageProbability,
  };
}

/** Rows of the table of input quantities; shared by the screen, the print form and Excel. */
export function metricRows(g: GumCalculationResult): Array<{ key: string; label: string; value: (v: string) => string }> {
  const d = g.detailDecimals;
  const L = t.calc.rows;
  const of = (key: "mean" | "uA" | "uB" | "ui" | "ci" | "contribution", decimals: number) => ({ key, label: L[key], value: (v: string) => num(g.stats[v]?.[key], decimals) });
  return [
    { key: "unit", label: L.unit, value: (v) => g.stats[v]?.unit || "—" }, of("mean", d), { key: "n", label: L.n, value: (v) => String(g.stats[v]?.n ?? "") },
    of("uA", d + 1), of("uB", d + 1), of("ui", d + 1), of("ci", 4), of("contribution", d + 1),
  ];
}
export const correlationText = (g: GumCalculationResult) => g.correlationDetails.map((c) => `r(${c.v1}, ${c.v2}) = ${num(c.r, 3)}`).join("; ");
