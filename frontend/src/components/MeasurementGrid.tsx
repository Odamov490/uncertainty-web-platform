import { Plus, X } from "lucide-react";
import React, { useRef } from "react";
import { toast } from "sonner";
import { parseNum, splitNumberTokens } from "@shared/index";
import { t } from "../i18n/uz";
import { cn } from "../lib/cn";
import { Button, type Option } from "./ui/index";

const T = t.calc;
export interface GridColumn { key: string; label: React.ReactNode; name?: string; options?: Option[]; width?: number; text?: boolean; placeholder?: string }
type Row = Record<string, any>;

/** Cells of a copied block. Tabs and semicolons keep empty cells; otherwise only numbers are split, so 0,36 stays whole. */
function parseBlock(raw: string): string[][] {
  return raw.replace(/\r/g, "").split("\n").filter((l) => l.trim()).map((line) => {
    if (line.includes("\t")) return line.split("\t").map((c) => c.trim());
    if (line.includes(";")) return line.split(";").map((c) => c.trim());
    const parts = splitNumberTokens(line);
    return parts.length > 1 && parts.every((x) => Number.isFinite(parseNum(x))) ? parts : [line.trim()];
  });
}

const cellInput = "min-h-touch w-full bg-transparent px-2 text-sm outline-none focus:bg-primary-soft disabled:text-ink md:min-h-[40px]";

/** Editable table: paste from Excel at any cell, Enter goes one row down, the last row adds a new one. */
export function MeasurementGrid<R extends Row>({ columns, rows, onChange, blank, disabled, head, min = 1, numbered = true }: {
  columns: GridColumn[]; rows: R[]; onChange: (rows: R[]) => void; blank: () => R; disabled?: boolean; head?: Array<{ label: string; cell: (key: string) => React.ReactNode }>; min?: number; numbered?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const focus = (i: number, j: number) => requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(`[data-cell="${i}-${j}"]`)?.focus());
  const set = (i: number, key: string, v: string) => onChange(rows.map((r, x) => (x === i ? { ...r, [key]: v } : r)));

  const paste = (e: React.ClipboardEvent, i: number, j: number) => {
    const raw = e.clipboardData.getData("text");
    if (!/[\t\n;]/.test(raw.trim())) return;
    // A list typed into one text cell, such as "9,96; 10,01", belongs to that cell.
    if (columns[j].text && !/[\t\n]/.test(raw.trim())) return;
    e.preventDefault();
    let block = parseBlock(raw);
    // Column titles copied together with the numbers are skipped.
    if (block.length > 1 && !columns[j].text && block[0].every((c) => !Number.isFinite(parseNum(c)))) block = block.slice(1);
    if (!block.length || !block.some((r) => r.some((c) => c !== ""))) return void toast.error(T.pasteEmpty);
    const next = [...rows];
    block.forEach((cells, a) => {
      const row: Row = { ...(next[i + a] ?? blank()) };
      cells.forEach((c, b) => {
        const col = columns[j + b];
        if (!col) return;
        if (!col.options) row[col.key] = c;
        else if (col.options.some((o) => o.value === c)) row[col.key] = c;
      });
      next[i + a] = row as R;
    });
    onChange(next);
    toast.success(`${block.length} ${T.pasted}`);
  };
  const keys = (e: React.KeyboardEvent, i: number, j: number) => {
    if ((e.key === "Enter" && !e.ctrlKey && !e.metaKey) || e.key === "ArrowDown") {
      e.preventDefault();
      if (i === rows.length - 1 && e.key === "Enter") onChange([...rows, blank()]);
      focus(i + 1, j);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      focus(i - 1, j);
    }
  };

  return (
    <div>
      <div ref={box} className="scroll-thin relative overflow-x-auto rounded-lg border border-line">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line bg-sunken text-left">
              {numbered && <th className="w-24 px-2 py-2 font-medium text-muted">{T.rowNo}</th>}
              {columns.map((c) => <th key={c.key} style={{ minWidth: c.width ?? 96 }} className="border-l border-line px-2 py-2 font-semibold first:border-l-0">{c.label}</th>)}
              {!disabled && <th className="w-10" />}
            </tr>
            {head?.map((h) => (
              <tr key={h.label} className="border-b border-line">
                {numbered && <th scope="row" className="whitespace-nowrap px-2 text-left text-xs font-medium text-muted">{h.label}</th>}
                {columns.map((c) => <td key={c.key} className="border-l border-line p-0">{h.cell(c.key)}</td>)}
                {!disabled && <td />}
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-line/60 last:border-0">
                {numbered && <td className="px-2 text-muted">{i + 1}</td>}
                {columns.map((c, j) => {
                  const label = `${c.name ?? (typeof c.label === "string" ? c.label : c.key)}, ${i + 1}`;
                  const bad = !c.text && !c.options && String(r[c.key] ?? "").trim() !== "" && !/^[+-]?(\d+([.,]\d*)?|[.,]\d+)(e[+-]?\d+)?$/i.test(String(r[c.key]).trim());
                  return (
                    <td key={c.key} className="border-l border-line/60 p-0 first:border-l-0">
                      {c.options ? (
                        <select aria-label={label} disabled={disabled} value={r[c.key] ?? ""} onChange={(e) => set(i, c.key, e.target.value)} className={cellInput}>
                          {!c.options.some((o) => o.value === (r[c.key] ?? "")) && <option value={r[c.key] ?? ""}>{r[c.key] || "—"}</option>}
                          {c.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      ) : (
                        <input data-cell={`${i}-${j}`} aria-label={label} aria-invalid={bad || undefined} title={bad ? t.common.notNumber : undefined} disabled={disabled} value={r[c.key] ?? ""} placeholder={c.placeholder} inputMode={c.text ? undefined : "decimal"} onChange={(e) => set(i, c.key, e.target.value)} onPaste={(e) => paste(e, i, j)} onKeyDown={(e) => keys(e, i, j)} className={cn(cellInput, !c.text && "font-mono", bad && "bg-bad-soft text-bad")} />
                      )}
                    </td>
                  );
                })}
                {!disabled && <td className="text-center">{rows.length > min && <Button variant="ghost" size="icon" tabIndex={-1} aria-label={`${T.removeRow} ${i + 1}`} onClick={() => onChange(rows.filter((_, x) => x !== i))}><X className="h-4 w-4 text-muted" /></Button>}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!disabled && <Button size="sm" variant="ghost" className="mt-2" icon={<Plus className="h-4 w-4" />} onClick={() => { onChange([...rows, blank()]); focus(rows.length, 0); }}>{T.addRow}</Button>}
    </div>
  );
}
/** Bare input for the header rows of a grid. */
export const gridInput = cn(cellInput, "font-mono");
