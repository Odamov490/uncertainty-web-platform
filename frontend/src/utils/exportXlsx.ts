import * as XLSX from "xlsx";
import { fmt } from "@shared/index";
import type { GumCalculationResult, ProtocolFull } from "../types/platform";

export function exportProtocolToXlsx(protocol: ProtocolFull, calcResult: GumCalculationResult | null) {
  const wb = XLSX.utils.book_new();

  const metaRows = [
    ["Bayonnoma raqami", protocol.code],
    ["Sana", protocol.date],
    ["Mahsulot nomi", protocol.product],
    ["Norma standarti", protocol.normStd],
    ["Sinov uslubi", protocol.methodStd],
    ["Holati", protocol.status],
    ["Formula", `${protocol.resultSymbol} = ${protocol.formula}`],
    ["Hisoblash rejimi", calcResult?.calcMode || protocol.calcMode || "gum"],
  ];
  if (calcResult) {
    metaRows.push(
      ["Natija (y)", `${fmt(calcResult.y, calcResult.decimals)} ${calcResult.resultUnit}`],
      ["u_c(y)", fmt(calcResult.uC, calcResult.detailDecimals)],
      ["v_eff", Number.isFinite(calcResult.veff) ? fmt(calcResult.veff, 2) : "∞"],
      ["k", fmt(calcResult.k, 2)],
      ["Kengaytirilgan U", fmt(calcResult.U, calcResult.decimals)],
      ["ILAC-G8 P_dan (%)", fmt(calcResult.decision.pFrom, 2)],
      ["ILAC-G8 P_gacha (%)", fmt(calcResult.decision.pTo, 2)],
      ["Xulosa", calcResult.decision.status]
    );
  }
  const wsMeta = XLSX.utils.aoa_to_sheet(metaRows);
  XLSX.utils.book_append_sheet(wb, wsMeta, "Bayonnoma");

  const eqRows = [
    ["№", "Kattalik", "Uskuna nomi", "Diapazon", "Birlik", "Xatolik", "Turi"],
    ...protocol.equipment.map((e, i) => [i + 1, e.param, e.name, e.range, e.unit, e.error, e.mode]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(eqRows), "Uskunalar");

  const measRows = [
    ["№", ...protocol.variables],
    ...protocol.rows.map((r, i) => [i + 1, ...protocol.variables.map((v) => r[v] ?? "")]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(measRows), "Olchashlar");

  const slug = (protocol.code || "bayonnoma").replace(/[^\w\-]+/g, "_");
  XLSX.writeFile(wb, `Bayonnoma_${slug}.xlsx`);
}

export function exportGenericTableToXlsx(filename: string, sheetName: string, rows: Array<Array<string | number>>) {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename);
}
