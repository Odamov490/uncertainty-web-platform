import { type GumCalculationResult, sortExecutors } from "@shared/index";
import { describeRule } from "../../components/CalcRule";
import { MathView } from "../../components/MathView";
import { PSection, PTable, PrintDocument } from "../../components/PrintDocument";
import { interval } from "../../components/ResultCard";
import { labelOf } from "../../components/status";
import { t } from "../../i18n/uz";
import { num, plain } from "../../lib/format";
import { exportXlsx } from "../../lib/xlsx";
import { type Doc, correlationText, metricRows } from "./model";

const P = t.calc.print;

export function ProtocolPrint({ protocol: p, doc: d, result: g }: { protocol: any; doc: Doc; result: GumCalculationResult | null }) {
  const judged = g && (g.decision.normMin !== null || g.decision.normMax !== null);
  let n = 0;
  const title = (s: string) => `${++n}. ${s}`;
  return (
    <PrintDocument
      kind="PROTOCOL" title={P.title} number={p.code} date={d.date} token={p.verifyToken} draft={p.status !== "APPROVED" && p.status !== "ARCHIVED"}
      facts={[[t.calc.product, d.product], [t.calc.norm, d.normStd], [t.calc.method, d.methodStd], [P.model, <MathView key="m" symbol={d.resultSymbol} formula={d.formula} variables={d.variables} className="text-[11pt]" />], [t.calc.rule, describeRule(g ?? d)], [t.common.status, `${labelOf(p.status)}, ${p.version}-${t.calc.version}`]]}
      signatures={sortExecutors(d.executors).map((e) => ({ role: e.cat, name: e.name }))}
    >
      {d.equipment.length > 0 && (
        <PSection title={title(P.equipment)}><PTable head={[t.calc.param, t.calc.equipmentName, P.serial, t.calc.range, t.calc.error]} rows={d.equipment.map((e) => [e.param, e.name, e.serialNumber, [e.range, e.unit].filter(Boolean).join(" "), `±${plain(e.error)} ${e.mode === "pct" ? "%" : e.unit}`])} /></PSection>
      )}
      <PSection title={title(P.measurements)}><PTable head={["№", ...d.variables.map((v) => `${v}${d.meta[v]?.unit ? `, ${d.meta[v].unit}` : ""}`)]} rows={d.rows.map((r, i) => [i + 1, ...d.variables.map((v) => plain(r[v]))])} /></PSection>
      {g && (
        <>
          <PSection title={title(P.calc)}>
            <PTable head={[t.calc.quantity, ...d.variables]} rows={metricRows(g).map((m) => [m.label, ...d.variables.map(m.value)])} />
            {g.correlationDetails.length > 0 && <p className="mt-1">{correlationText(g)}</p>}
            <p className="mt-1">u_c = {num(g.uC, g.detailDecimals + 1)} {g.resultUnit}; ν_eff = {num(g.veff, 2)}; k = {num(g.k, 2)}; U = k · u_c = {num(g.U, g.detailDecimals + 1)} {g.resultUnit}</p>
          </PSection>
          <div className="mt-4 flex break-inside-avoid items-center justify-between border-2 border-black px-3 py-2 text-[12pt] font-bold"><span>{P.result}</span><span>{g.resultSymbol} = ({num(g.y, g.decimals)} ± {num(g.U, g.decimals)}) {g.resultUnit}</span></div>
          {g.warnings.length > 0 && <ul className="mt-2 list-disc pl-5 text-[9pt]">{g.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
          {judged && (
            <PSection title={title(P.decision)}><PTable head={["", P.requirement, P.probability]} rows={[
              ...(g.decision.normMin !== null ? [[P.from, `${plain(g.decision.normMin)} ${g.resultUnit}`, `${num(g.decision.pFrom, 2)} %`]] : []), ...(g.decision.normMax !== null ? [[P.to, `${plain(g.decision.normMax)} ${g.resultUnit}`, `${num(g.decision.pTo, 2)} %`]] : []),
              [t.protocols.decision, interval(g.decision.normMin, g.decision.normMax, g.resultUnit), <b key="d">{labelOf(g.decision.status)}</b>],
            ]} /></PSection>
          )}
        </>
      )}
      {p.overrideReason && <p className="mt-3">{t.calc.override}: {p.overrideReason}</p>}
    </PrintDocument>
  );
}

export function exportProtocol(p: any, d: Doc, g: GumCalculationResult | null) {
  return exportXlsx(p.code, [
    { name: P.title, rows: [
      [t.common.code, p.code], [t.common.date, d.date], [t.common.status, labelOf(p.status)], [t.calc.product, d.product], [t.calc.norm, d.normStd], [t.calc.method, d.methodStd], [t.calc.formula, `${d.resultSymbol} = ${d.formula}`], [t.calc.rule, describeRule(g ?? d)],
      ...(g ? [["y", g.y], ["u_c", g.uC], ["ν_eff", Number.isFinite(g.veff) ? g.veff : "∞"], ["k", g.k], ["U", g.U], [t.calc.unit, g.resultUnit], ["P_dan, %", g.decision.normMin === null ? "" : g.decision.pFrom], ["P_gacha, %", g.decision.normMax === null ? "" : g.decision.pTo], [t.protocols.decision, g.decision.normMin === null && g.decision.normMax === null ? "" : labelOf(g.decision.status)]] as Array<Array<string | number>> : []),
    ] },
    { name: P.equipment, rows: [[t.calc.param, t.calc.equipmentName, P.serial, t.calc.range, t.calc.unit, t.calc.error, t.calc.mode], ...d.equipment.map((e) => [e.param, e.name, e.serialNumber ?? "", e.range, e.unit, e.error, e.mode === "pct" ? "%" : t.equipment.absolute])] },
    { name: P.measurements, rows: [["№", ...d.variables], ...d.rows.map((r, i) => [i + 1, ...d.variables.map((v) => r[v] ?? "")])] },
    ...(g ? [{ name: P.calc, rows: [[t.calc.quantity, ...d.variables], ...metricRows(g).map((m) => [m.label, ...d.variables.map(m.value)])] }] : []),
  ]);
}
