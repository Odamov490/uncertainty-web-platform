import { type GumCalculationResult, fmt } from "@shared/index";
import type { EquipmentItem, Executor, VariableMetaInput } from "../types/platform";
import { QrCodeBox } from "./QrCodeBox";
import { LabLetterhead, reportTable } from "./ReportSheet";
import { labelOf } from "./ui";

export interface MetricRow {
  label: string;
  mathHtml: string;
  render: (v: string) => string;
}

export function ProtocolPrintSheet(p: {
  code: string;
  status: string;
  version: number;
  verifyToken?: string | null;
  date: string;
  product: string;
  normStd: string;
  methodStd: string;
  resultSymbol: string;
  formula: string;
  variables: string[];
  meta: Record<string, VariableMetaInput>;
  equipment: EquipmentItem[];
  rows: Array<Record<string, string>>;
  executors: Executor[];
  result: GumCalculationResult | null;
  metricRows: MetricRow[];
}) {
  const r = p.result;
  const d = r?.decision;
  const heading = "font-bold text-xs mb-1";
  const hasNorm = d && (d.normMin !== null || d.normMax !== null);
  return (
    <section className="hidden print:block text-slate-900 text-xs space-y-3">
      <LabLetterhead />
      <div className="border-y-2 border-slate-900 py-1.5 text-center">
        <h1 className="text-sm font-extrabold uppercase">O‘lchov noaniqligi bayonnomasi</h1>
        <p className="text-[10px] text-slate-600">ISO/IEC Guide 98-3:2008 va ILAC-G8:09/2019 asosida</p>
      </div>
      <table className={reportTable}>
        <tbody>
          <tr><th className="text-left w-1/3">Raqam, sana</th><td>{p.code}, {p.date} ({p.version}-versiya, {labelOf(p.status).toLowerCase()})</td></tr>
          <tr><th className="text-left">Mahsulot nomi</th><td>{p.product || "—"}</td></tr>
          <tr><th className="text-left">Norma standarti</th><td>{p.normStd || "—"}</td></tr>
          <tr><th className="text-left">Sinov uslubi</th><td>{p.methodStd || "—"}</td></tr>
          <tr><th className="text-left">Hisoblash modeli</th><td className="font-mono">{p.resultSymbol} = {p.formula}</td></tr>
        </tbody>
      </table>

      {p.equipment.length > 0 && (
        <div>
          <h2 className={heading}>1. O‘lchov uskunalari</h2>
          <table className={reportTable}>
            <thead><tr><th>Kattalik</th><th>Uskuna</th><th>Seriya №</th><th>Diapazon</th><th>Xatolik</th></tr></thead>
            <tbody>
              {p.equipment.map((e, i) => (
                <tr key={i}><td className="text-center font-mono">{e.param}</td><td>{e.name}</td><td>{e.serialNumber || "—"}</td><td>{e.range} {e.unit}</td><td>{e.error} {e.mode === "pct" ? "%" : e.unit}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div>
        <h2 className={heading}>2. O‘lchash natijalari</h2>
        <table className={reportTable}>
          <thead><tr><th className="w-12">№</th>{p.variables.map((v) => <th key={v}>{v}{p.meta[v]?.unit && `, ${p.meta[v].unit}`}</th>)}</tr></thead>
          <tbody className="text-center">
            {p.rows.map((row, i) => (
              <tr key={i}><td>{i + 1}</td>{p.variables.map((v) => <td key={v} className="font-mono">{row[v] || "—"}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>

      {r && d && (
        <>
          <div className="break-inside-avoid">
            <h2 className={heading}>3. Noaniqlikni hisoblash</h2>
            <table className={reportTable}>
              <thead><tr><th className="text-left">Ko‘rsatkich</th>{p.variables.map((v) => <th key={v}>{v}</th>)}</tr></thead>
              <tbody>
                {p.metricRows.map((m) => (
                  <tr key={m.label}><td>{m.label}</td>{p.variables.map((v) => <td key={v} className="text-center font-mono">{m.render(v)}</td>)}</tr>
                ))}
                {r.correlationDetails.length > 0 && (
                  <tr><td>Korrelyatsiya</td><td colSpan={p.variables.length} className="font-mono">{r.correlationDetails.map((c) => `r(${c.v1},${c.v2}) = ${fmt(c.r, 3)}`).join(", ")}</td></tr>
                )}
                <tr><td>Yig‘ma</td><td colSpan={p.variables.length} className="font-mono">u_c = {fmt(r.uC, r.detailDecimals + 1)}, k = {fmt(r.k, 2)} (P = {r.coverageProbability}%), U = {fmt(r.U, r.detailDecimals + 1)} {r.resultUnit}</td></tr>
              </tbody>
            </table>
          </div>
          <div className="border-2 border-slate-900 p-2.5 flex justify-between font-extrabold text-sm break-inside-avoid">
            <span>Sinov natijasi</span>
            <span>{r.resultSymbol} = {fmt(r.y, r.decimals)} ± {fmt(r.U, r.decimals)} {r.resultUnit}</span>
          </div>
          {hasNorm && (
            <div className="break-inside-avoid">
              <h2 className={heading}>4. Muvofiqlik to‘g‘risida qaror (ILAC-G8)</h2>
              <table className={reportTable}>
                <thead><tr><th></th><th>Talab</th><th>Muvofiqlik ehtimoli</th></tr></thead>
                <tbody className="text-center">
                  {d.normMin !== null && <tr><td>dan</td><td>{d.normMin}</td><td>{fmt(d.pFrom, 2)}%</td></tr>}
                  {d.normMax !== null && <tr><td>gacha</td><td>{d.normMax}</td><td>{fmt(d.pTo, 2)}%</td></tr>}
                  <tr><td>Xulosa</td><td colSpan={2} className="font-extrabold">{labelOf(d.status)}</td></tr>
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <div className="flex items-end justify-between gap-6 pt-3 break-inside-avoid">
        <div className="flex-1 space-y-4">
          {p.executors.map((ex, i) => (
            <div key={i} className="flex justify-between border-b border-dashed border-slate-500 pb-1">
              <span>{ex.cat} — {ex.name}</span>
              <span>Imzo: _______________</span>
            </div>
          ))}
        </div>
        <QrCodeBox token={p.verifyToken} size={84} label={p.code} />
      </div>
    </section>
  );
}
