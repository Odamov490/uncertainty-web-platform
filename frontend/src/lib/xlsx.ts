/** The library is loaded only when something is exported or imported. */
export type Cell = string | number | null;

export async function exportXlsx(fileName: string, sheets: Array<{ name: string; rows: Cell[][] }>) {
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  for (const s of sheets) {
    const sheet = XLSX.utils.aoa_to_sheet(s.rows);
    const widths = (s.rows[0] ?? []).map((_, i) => Math.min(60, Math.max(8, ...s.rows.map((r) => String(r[i] ?? "").length + 2))));
    sheet["!cols"] = widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(book, sheet, s.name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31));
  }
  XLSX.writeFile(book, `${fileName.replace(/[^\p{L}\p{N}_.-]+/gu, "_")}.xlsx`);
}

/** First sheet of an .xlsx, .xls or .csv file as text rows. */
export async function readRows(file: File): Promise<string[][]> {
  const XLSX = await import("xlsx");
  const isCsv = /\.csv$/i.test(file.name);
  const book = isCsv ? XLSX.read(await file.text(), { type: "string", raw: true }) : XLSX.read(await file.arrayBuffer());
  const sheet = book.Sheets[book.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: "" });
  return rows.map((r) => r.map((c) => String(c ?? "").trim())).filter((r) => r.some(Boolean));
}
