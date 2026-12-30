import React from "react";
import { cn } from "../lib/cn";

/** Small result table on screen; the first column is text, the rest are numbers unless `text` lists them. */
export function SimpleTable({ head, rows, text = [0] }: { head: React.ReactNode[]; rows: React.ReactNode[][]; text?: number[] }) {
  const align = (j: number) => (text.includes(j) ? "text-left" : "text-right font-mono");
  return (
    <div className="scroll-thin relative overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-line">{head.map((h, j) => <th key={j} className={cn("whitespace-nowrap px-2 py-2 font-medium text-muted first:pl-0", text.includes(j) ? "text-left" : "text-right")}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-line/60 last:border-0">{r.map((c, j) => <td key={j} className={cn("h-10 px-2 first:pl-0", align(j))}>{c === "" || c === null || c === undefined ? "—" : c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
