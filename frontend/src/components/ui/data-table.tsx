import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import { motion } from "framer-motion";
import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { t } from "../../i18n/uz";
import { cn } from "../../lib/cn";
import { type Cell, exportXlsx } from "../../lib/xlsx";
import { Alert, Button, EmptyState, Input, SkeletonRows } from "./primitives";

export interface Column<T> {
  header: string;
  /** Plain value: used for sorting, search and Excel. */
  value: (row: T) => Cell;
  /** What is shown; the value itself when omitted. */
  cell?: (row: T) => React.ReactNode;
  align?: "right" | "center";
  mono?: boolean;
  /** Not repeated in the phone card. */
  hideOnPhone?: boolean;
  /** Only in Excel. */
  exportOnly?: boolean;
}

/** Sortable, searchable, paged table that turns into cards on phones. */
export function DataTable<T extends { id: string }>({ rows, columns, loading, error, onRetry, href, onRowClick, actions, toolbar, empty, exportName, pageSize = 25, searchable = true }: {
  rows: T[] | null; columns: Column<T>[]; loading?: boolean; error?: string; onRetry?: () => void;
  href?: (row: T) => string; onRowClick?: (row: T) => void; actions?: (row: T) => React.ReactNode;
  toolbar?: React.ReactNode; empty: { title: string; hint?: string; action?: React.ReactNode }; exportName?: string; pageSize?: number; searchable?: boolean;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ i: number; dir: 1 | -1 } | null>(null);
  const [page, setPage] = useState(0);
  const visible = columns.filter((c) => !c.exportOnly);

  const found = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    let list = (rows ?? []).filter((r) => {
      if (!words.length) return true;
      const text = columns.map((c) => c.value(r) ?? "").join(" ").toLowerCase();
      return words.every((w) => text.includes(w));
    });
    if (sort) {
      const v = visible[sort.i].value;
      list = [...list].sort((a, b) => {
        const [x, y] = [v(a), v(b)];
        if (x === y) return 0;
        // Missing values stay last in both directions.
        if (x === null || x === "") return 1;
        if (y === null || y === "") return -1;
        return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "uz", { numeric: true })) * sort.dir;
      });
    }
    return list;
  }, [rows, query, sort, columns]);

  const pages = Math.max(1, Math.ceil(found.length / pageSize));
  const current = Math.min(page, pages - 1);
  const shown = found.slice(current * pageSize, (current + 1) * pageSize);
  const open = href ? (r: T) => navigate(href(r)) : onRowClick;
  const show = (c: Column<T>, r: T) => {
    const v = c.cell ? c.cell(r) : c.value(r);
    return v === null || v === undefined || v === "" ? "—" : v;
  };
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  if (error && !rows) return <Alert action={onRetry && <Button size="sm" onClick={onRetry}>{t.common.retry}</Button>}>{error}</Alert>;
  if (!rows) return <SkeletonRows />;
  if (!rows.length && !toolbar) return <EmptyState {...empty} />;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {searchable && (
          <div className="relative min-w-[200px] flex-1 md:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input type="search" aria-label={t.common.search} placeholder={t.common.search} value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} className="pl-9" />
          </div>
        )}
        {toolbar}
        {exportName && found.length > 0 && (
          <Button
            className="ml-auto"
            icon={<Download className="h-4 w-4" />}
            onClick={() => exportXlsx(exportName, [{ name: exportName, rows: [columns.map((c) => c.header), ...found.map((r) => columns.map((c) => c.value(r)))] }])}
          >
            Excel
          </Button>
        )}
      </div>
      {!found.length ? (
        rows.length ? <EmptyState title={t.common.nothingFound} hint={t.common.nothingFoundHint} /> : <EmptyState {...empty} />
      ) : (
        <>
          <div className={cn("relative hidden overflow-x-auto rounded-xl border border-line bg-surface md:block", loading && "opacity-60")}>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left text-muted">
                  {visible.map((c, i) => (
                    <th key={c.header} aria-sort={sort?.i === i ? (sort.dir === 1 ? "ascending" : "descending") : undefined} className={cn("h-10 whitespace-nowrap px-4 font-medium", c.align === "right" && "text-right", c.align === "center" && "text-center")}>
                      <button type="button" className="inline-flex items-center gap-1 hover:text-ink" onClick={() => setSort((s) => (s?.i !== i ? { i, dir: 1 } : s.dir === 1 ? { i, dir: -1 } : null))}>
                        {c.header}
                        {sort?.i === i && (sort.dir === 1 ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />)}
                      </button>
                    </th>
                  ))}
                  {actions && <th className="sticky right-0 w-0 bg-surface px-2"><span className="sr-only">{t.common.actions}</span></th>}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr
                    key={r.id}
                    onClick={open && (() => open(r))}
                    onKeyDown={open && ((e) => e.key === "Enter" && e.target === e.currentTarget && open(r))}
                    tabIndex={open ? 0 : undefined}
                    className={cn("border-b border-line/60 last:border-0", open && "cursor-pointer transition-colors hover:bg-sunken/60")}
                  >
                    {visible.map((c) => (
                      <td key={c.header} className={cn("h-11 px-4 py-2", c.align === "right" && "text-right", c.align === "center" && "text-center", c.mono && "whitespace-nowrap font-mono")}>{show(c, r)}</td>
                    ))}
                    {actions && <td className="sticky right-0 bg-surface px-2" onClick={stop} onKeyDown={stop}><div className="flex justify-end gap-1">{actions(r)}</div></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-2 md:hidden">
            {shown.map((r, i) => (
              <motion.li key={r.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18, delay: Math.min(i, 8) * 0.02 }}>
                <div onClick={open && (() => open(r))} className={cn("rounded-xl border border-line bg-surface p-4", open && "active:bg-sunken")}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-[140px] flex-1 break-words font-semibold">{open ? <button type="button" className="text-left">{show(visible[0], r)}</button> : show(visible[0], r)}</div>
                    {actions && <div className="-mr-2 -mt-2 flex shrink-0" onClick={stop}>{actions(r)}</div>}
                  </div>
                  <dl className="mt-2 space-y-1">
                    {visible.slice(1).filter((c) => !c.hideOnPhone && c.value(r) !== "" && c.value(r) != null).map((c) => (
                      <div key={c.header} className="flex items-baseline justify-between gap-4">
                        <dt className="shrink-0 text-xs text-muted">{c.header}</dt>
                        <dd className={cn("min-w-0 break-words text-right text-sm", c.mono && "font-mono")}>{show(c, r)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </motion.li>
            ))}
          </ul>
          {pages > 1 && (
            <div className="flex items-center justify-end gap-2 text-sm text-muted">
              <span>{current * pageSize + 1}–{Math.min(found.length, (current + 1) * pageSize)} / {found.length}</span>
              <Button size="icon" variant="ghost" aria-label={t.common.previous} disabled={!current} onClick={() => setPage(current - 1)}><ChevronLeft className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" aria-label={t.common.next} disabled={current >= pages - 1} onClick={() => setPage(current + 1)}><ChevronRight className="h-4 w-4" /></Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
