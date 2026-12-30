import React from "react";
import type { MethodCriteriaInput, MethodEvaluation } from "@shared/index";
import { SimpleTable } from "../../components/SimpleTable";
import { XYPlot } from "../../components/XYPlot";
import { StatusBadge, labelOf } from "../../components/status";
import { t } from "../../i18n/uz";
import { num, plain } from "../../lib/format";

const T = t.verification;
export interface TableData { head: string[]; rows: React.ReactNode[][]; text: number[] }
type Show = (code: string) => React.ReactNode;
const onScreen: Show = (code) => <StatusBadge code={code} />;

/** Digits so that U is shown with two significant figures. */
const digits = (u: number, fallback = 4) => (u > 0 ? Math.min(8, Math.max(0, 1 - Math.floor(Math.log10(u)))) : fallback);

export function equipmentTable(type: string, r: any, show: Show): TableData {
  if (type === "COMPARISON") {
    return {
      head: [T.indicator, T.value, T.criterion, T.resultHead.verdict], text: [0, 2, 3],
      rows: [...(r.en !== null ? [["En", num(r.en, 3), "|En| ≤ 1", show(r.enStatus)]] : []), ...(r.z !== null ? [["z", num(r.z, 3), "|z| ≤ 2", show(r.zStatus)]] : [])],
    };
  }
  const H = T.resultHead;
  const withP = r.rule === "ILAC_G8";
  return {
    head: [T.nominal, H.n, H.mean, H.error, H.sd, H.uC, H.k, H.U, H.mpe, ...(withP ? [H.P] : []), H.verdict], text: [withP ? 10 : 9],
    rows: r.points.map((p: any) => {
      const d = digits(p.U);
      return [plain(p.nominal), p.n, num(p.mean, d), num(p.error, d), num(p.sd, d + 1), num(p.uC, d + 1), num(p.k, 2), num(p.U, d), `±${num(p.mpeAbs, d)}`, ...(withP ? [num(p.probabilityWithinMpe, 1)] : []), show(p.status)];
    }),
  };
}
/** Which points failed; tells where a conditionally suitable instrument may be used. */
export function pointSummary(r: any): string {
  if (!r?.points) return "";
  const names = (ok: boolean) => r.points.filter((p: any) => p.compliant === ok).map((p: any) => plain(p.nominal)).join("; ");
  const [good, bad] = [names(true), names(false)];
  return bad ? [`${T.failedAt}: ${bad}`, good && `${T.limitedTo}: ${good}`].filter(Boolean).join(". ") : "";
}
export function EquipmentResult({ type, result }: { type: string; result: any }) {
  const summary = pointSummary(result);
  return <><SimpleTable {...equipmentTable(type, result, onScreen)} />{summary && <p className="mt-3 text-sm">{summary}</p>}</>;
}

// ------------------------------------------------------------------ method
export const BLOCKS = ["b1", "b2", "b3", "b4", "b5", "b6", "b7"] as const;
export type BlockKey = (typeof BLOCKS)[number];
type Row = [name: string, value: string, criterion: string, pass: boolean | null];

export function methodRows(r: MethodEvaluation, c: MethodCriteriaInput): Record<BlockKey, Row[]> {
  const N = T.names;
  const { b1, b2, b3, b4, b5, b6, b7 } = r;
  const range = ([a, b]: [number, number]) => `${num(a, 5)} … ${num(b, 5)}`;
  const limitIp = c.maxRsdIpPct || c.maxRsdPct;
  const recovery = Boolean(c.recMin && c.recMax);
  return {
    b1: b1 ? [
      [N.mean, `${num(b1.mean, 4)} (n = ${b1.n})`, "", null], [N.s, num(b1.s, 5), "", null], [N.rsd, `${num(b1.rsdPct, 3)} %`, c.maxRsdPct ? `≤ ${plain(c.maxRsdPct)} %` : "", b1.rsdPass],
      ...(b1.chi2 !== null ? [[N.chi2, num(b1.chi2, 3), `≤ ${num(b1.chi2Crit, 3)}`, b1.chi2Pass] as Row] : []), [N.r, num(b1.repeatabilityLimit, 5), "", null],
    ] : [],
    b2: b2 ? [[N.sr, num(b2.sr, 5), "", null], [N.sB, num(b2.sB, 5), "", null], [N.sIP, num(b2.sIP, 5), "", null], [N.rsdIP, `${num(b2.rsdIP, 3)} %`, limitIp ? `≤ ${plain(limitIp)} %` : "", limitIp ? b2.compliant : null]] : [],
    b3: b3 ? [
      [N.bias, num(b3.bias, 5), "", null], [N.rec, `${num(b3.recoveryPct, 2)} %`, recovery ? `${plain(c.recMin)}–${plain(c.recMax)} %` : "", b3.recPass],
      [N.t, `${num(b3.tStat, 3)}, ${b3.biasSignificant ? T.significant : T.notSignificant}`, `t(0,975) = ${num(b3.tCrit, 3)}`, null], [N.en, num(b3.en, 3), `|En| ≤ 1${recovery ? ` (${T.infoOnly})` : ""}`, recovery ? null : b3.enPass],
    ] : [],
    b4: b4 ? [
      [N.eq, `y = ${num(b4.slope, 5)}·x ${b4.intercept < 0 ? "−" : "+"} ${num(Math.abs(b4.intercept), 5)}`, "", null], [N.range, `${plain(Math.min(...b4.residuals.map((p) => p.x)))} … ${plain(Math.max(...b4.residuals.map((p) => p.x)))}`, "", null],
      [N.slopeCi, range(b4.ciSlope95), "", null], [N.interceptCi, range(b4.ciIntercept95), "", null], [N.rr, num(b4.r, 5), "", null], [N.r2, num(b4.r2, 5), c.minR2 ? `≥ ${plain(c.minR2)}` : "", c.minR2 ? b4.r2Pass : null], [N.syx, num(b4.syx, 6), "", null],
    ] : [],
    b5: b5 ? [[N.lod, num(b5.lod, 5), "", null], [N.loq, num(b5.loq, 5), c.maxLoq ? `≤ ${plain(c.maxLoq)}` : "", b5.compliant]] : [],
    b6: b6 ? [[N.uRw, `${num(b6.uRwPct, 3)} %`, "", null], [N.uBias, `${num(b6.uBiasPct, 3)} %`, "", null], [N.uc, `${num(b6.uCPct, 3)} %`, "", null], [N.U, `${num(b6.UPct, 2)} %${b6.UAbs !== null ? ` (${num(b6.UAbs, digits(b6.UAbs))})` : ""}`, c.maxUPct ? `≤ ${plain(c.maxUPct)} %` : "", b6.compliant]] : [],
    b7: b7 ? [...(b7.z !== null ? [[N.z, num(b7.z, 3), "|z| ≤ 2", b7.conclusion === "QONIQARLI" ? true : b7.conclusion === "QONIQARSIZ" ? false : null] as Row] : []), ...(b7.en !== null ? [[N.en, num(b7.en, 3), "|En| ≤ 1", Math.abs(b7.en) <= 1] as Row] : [])] : [],
  };
}
export function blockStatus(r: MethodEvaluation | null, key: BlockKey): string | null {
  const b = r?.[key];
  if (!b) return null;
  if (key === "b7") return r!.b7!.conclusion;
  if (r!.noCriteria.includes(key.toUpperCase())) return "SHARTLI";
  const ok = (b as { compliant: boolean | null }).compliant;
  return ok === null ? null : ok ? "MUVOFIQ" : "MUVOFIQ_EMAS";
}
const verdict = (p: boolean | null) => (p === null ? "—" : p ? T.passed : T.failed);
export const printRows = (rows: Row[]) => rows.map(([a, b, c, p]) => [a, b, c, verdict(p)]);
export const methodHead = [T.indicator, T.value, T.criterion, T.resultHead.verdict];

export function BlockRows({ rows }: { rows: Row[] }) {
  if (!rows.length) return null;
  return <SimpleTable head={methodHead} text={[0, 2, 3]} rows={rows.map(([a, b, c, p]) => [a, b, <span key="c" className="text-muted">{c || "—"}</span>, <span key="p" className={p === null ? "text-muted" : p ? "font-semibold text-ok" : "font-semibold text-bad"}>{verdict(p)}</span>])} />;
}
export function Calibration({ b4 }: { b4: NonNullable<MethodEvaluation["b4"]> }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 print:grid-cols-2">
      <XYPlot title={T.calGraph} points={b4.residuals} line={(x) => b4.slope * x + b4.intercept} />
      <XYPlot title={T.residuals} points={b4.residuals.map((p) => ({ x: p.x, y: p.residual }))} line={() => 0} />
    </div>
  );
}
export const residualTable = (b4: NonNullable<MethodEvaluation["b4"]>) => ({ head: ["X", "Y", "Ŷ", T.residual], rows: b4.residuals.map((p) => [plain(p.x), plain(p.y), num(p.yHat, 5), num(p.residual, 6)]) });
export { labelOf };
