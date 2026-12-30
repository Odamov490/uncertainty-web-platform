import { FileSpreadsheet, MoreHorizontal, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { CONTROL_RULES, parseNum } from "@shared/index";
import { ControlChart, chartDecimals, useControlChart } from "../components/ControlChart";
import { MeasurementGrid } from "../components/MeasurementGrid";
import { FormDialog, type FormField } from "../components/ResourcePage";
import { Alert, Badge, Button, Card, DataTable, Dialog, EmptyState, Facts, Field, Input, Menu, Page, SkeletonRows, ask } from "../components/ui/index";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { cn } from "../lib/cn";
import { date, num, plain, toNumber, today } from "../lib/format";
import { useEquipmentOptions, useMethods, useOptions } from "../lib/lookups";
import { useApi } from "../lib/useApi";
import { useSave } from "../lib/useSave";

const T = t.control;
const RULES = Object.entries(CONTROL_RULES).map(([value, label]) => ({ value, label }));
/** 31.01.2026 or 2026-01-31, as copied from a spreadsheet. */
const parseDate = (s: string): string | null => {
  const v = s.trim();
  if (!v) return today();
  const m = v.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  const iso = m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : v;
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(Date.parse(iso)) ? iso : null;
};

function ManyPoints({ series, onClose, onSaved }: { series: any; onClose: () => void; onSaved: () => void }) {
  const blank = () => ({ date: "", value: "", note: "" });
  const [rows, setRows] = useState(() => Array.from({ length: 5 }, blank));
  const { busy, save } = useSave();
  const submit = async () => {
    const filled = rows.filter((r) => r.value.trim() || r.date.trim());
    let n = 0;
    await save(async () => {
      const points = filled.map((r, i) => {
        const [d, v] = [parseDate(r.date), parseNum(r.value)];
        if (!d) throw new Error(`${i + 1}: ${T.badDate}`);
        if (!Number.isFinite(v)) throw new Error(`${i + 1}: ${t.common.notNumber}`);
        return { date: d, value: v, note: r.note };
      });
      if (!points.length) throw new Error(t.calc.pasteEmpty);
      for (const p of points) {
        await api.post(`/control-series/${series.id}/points`, p);
        n++;
        // Saved rows leave the table, so a retry after an error does not repeat them.
        setRows(filled.slice(n));
      }
      onClose();
    }, `${filled.length} ${T.saved}`);
    if (n) onSaved();
  };
  return (
    <Dialog open onClose={onClose} title={T.many} description={T.manyHint} footer={<><Button onClick={onClose}>{t.common.cancel}</Button><Button variant="primary" loading={busy} onClick={submit}>{t.common.save}</Button></>}>
      <MeasurementGrid rows={rows} onChange={setRows} blank={blank} columns={[{ key: "date", label: t.common.date, text: true, width: 120, placeholder: date(today()) }, { key: "value", label: t.chart.value, width: 110 }, { key: "note", label: t.common.notes, text: true, width: 160 }]} />
    </Dialog>
  );
}

function SeriesView({ s, reload, onEdit }: { s: any; reload: () => void; onEdit: () => void }) {
  const can = useCan();
  const navigate = useNavigate();
  const chart = useControlChart(s);
  const { busy, save } = useSave();
  const [point, setPoint] = useState({ date: today(), value: "", note: "" });
  const [many, setMany] = useState(false);
  const d = chart ? chartDecimals(chart.sd) : 4;
  const violations = chart?.violations ?? [];
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = toNumber(point.value);
    if (value === null) return void toast.error(t.common.notNumber);
    if (await save(() => api.post(`/control-series/${s.id}/points`, { ...point, value }))) {
      setPoint({ ...point, value: "", note: "" });
      reload();
    }
  };
  const remove = async (path: string, title: string) => {
    if ((await ask({ title, body: t.common.deleteBody, confirm: t.common.delete, danger: true })) === null) return;
    if (await save(() => api.del(path), t.common.deleted)) reload();
  };
  const openCase = async () => {
    const why = await ask({ title: T.caseTitle, body: T.caseBody, reason: T.describe, confirm: T.openCase });
    if (why === null) return;
    await api.post("/nonconformities", { source: "QC", sourceId: s.id, equipmentId: s.equipmentId, description: `${s.name}: ${why}` }).then((c) => navigate(`/nonconformities/${c.id}`), (e) => toast.error(e.message));
  };
  const byIndex = (i: number) => violations.filter((v) => v.index === i);
  const points = s.points.map((p: any, i: number) => ({ ...p, i }));
  return (
    <div className="min-w-0 space-y-4">
      <Card
        title={s.name}
        actions={<>
          {chart && <Badge tone={violations.length ? "bad" : "ok"}>{violations.length ? t.chart.outOfControl : t.chart.inControl}</Badge>}
          <Menu trigger={<Button size="icon" variant="ghost" aria-label={t.common.actions}><MoreHorizontal className="h-4 w-4" /></Button>} items={[{ label: t.common.edit, icon: <Pencil />, hidden: !can.review, onSelect: onEdit }, { label: T.openCase, icon: <TriangleAlert />, hidden: !can.write, onSelect: openCase }, { label: t.common.delete, icon: <Trash2 />, danger: true, hidden: !can.review, onSelect: () => remove(`/control-series/${s.id}`, t.common.deleteTitle) }]} />
        </>}
      >
        {violations.length > 0 && (
          <Alert className="mb-4" title={T.violation} action={can.write && <Button size="sm" onClick={openCase}>{T.openCase}</Button>}>
            <ul>{violations.slice(-4).map((v, i) => <li key={i}>{t.chart.point} {v.index + 1}, {date(s.points[v.index]?.date)}: {v.message}</li>)}</ul>
          </Alert>
        )}
        <ControlChart series={s} />
        {chart && <Facts className="mt-4 sm:grid-cols-3 lg:grid-cols-5" items={[[T.centerValue, <span className="font-mono">{num(chart.center, d)} {s.unit}</span>], ["s", <span className="font-mono">{num(chart.sd, d + 1)}</span>], ["±2s", <span className="font-mono">{num(chart.lcl2, d)} … {num(chart.ucl2, d)}</span>], ["±3s", <span className="font-mono">{num(chart.lcl3, d)} … {num(chart.ucl3, d)}</span>], [T.material, s.referenceMaterial?.name]]} />}
      </Card>
      {can.write && (
        <Card title={T.addPoint} actions={<Button size="sm" variant="ghost" icon={<FileSpreadsheet className="h-4 w-4" />} onClick={() => setMany(true)}>{T.many}</Button>}>
          <form onSubmit={add} className="grid items-end gap-3 sm:grid-cols-[160px_160px_1fr_auto]">
            <Field label={t.common.date}><Input type="date" value={point.date} onChange={(e) => setPoint({ ...point, date: e.target.value })} /></Field>
            <Field label={`${t.chart.value}${s.unit ? `, ${s.unit}` : ""}`}><Input inputMode="decimal" className="font-mono" value={point.value} onChange={(e) => setPoint({ ...point, value: e.target.value })} /></Field>
            <Field label={t.common.notes}><Input value={point.note} onChange={(e) => setPoint({ ...point, note: e.target.value })} /></Field>
            <Button type="submit" variant="primary" loading={busy}>{t.common.add}</Button>
          </form>
        </Card>
      )}
      <DataTable
        rows={[...points].reverse()} searchable={false} exportName={points.length ? s.name : undefined} empty={{ title: T.noPoints }}
        columns={[{ header: "№", value: (p) => p.i + 1, mono: true }, { header: t.common.date, value: (p) => p.date, cell: (p) => date(p.date), mono: true }, { header: t.chart.value, value: (p) => p.value, cell: (p) => `${plain(p.value)} ${s.unit}`, mono: true }, { header: t.common.notes, value: (p) => p.note }, { header: T.violation, value: (p) => byIndex(p.i).map((v) => v.message).join("; "), cell: (p) => <span className="text-bad">{byIndex(p.i).map((v) => v.message).join("; ")}</span> }]}
        actions={can.review ? (p) => <Button variant="ghost" size="icon" aria-label={`${t.common.delete}: ${p.i + 1}`} onClick={() => remove(`/control-series/${s.id}/points/${p.id}`, T.removePoint)}><Trash2 className="h-4 w-4" /></Button> : undefined}
      />
      {many && <ManyPoints series={s} onClose={() => setMany(false)} onSaved={reload} />}
    </div>
  );
}

function SeriesItem({ s, active, onSelect }: { s: any; active: boolean; onSelect: () => void }) {
  const chart = useControlChart(s);
  return (
    <button type="button" aria-current={active || undefined} onClick={onSelect} className={cn("flex min-h-[56px] w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-sunken", active && "bg-primary-soft hover:bg-primary-soft")}>
      <span className="min-w-0"><span className="block truncate text-sm font-medium">{s.name}</span><span className="block truncate text-xs text-muted">{s.equipment?.name ?? s.methodTemplate?.name ?? s.referenceMaterial?.name ?? "—"}, {s.points.length} {t.chart.point.toLowerCase()}</span></span>
      {chart && <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", chart.violations.length ? "bg-bad" : "bg-ok")} role="img" aria-label={chart.violations.length ? t.chart.outOfControl : t.chart.inControl} />}
    </button>
  );
}

export default function ControlChartsPage() {
  const can = useCan();
  const { data, error, reload } = useApi<any[]>("/control-series");
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<"new" | "edit" | null>(null);
  const equipment = useEquipmentOptions();
  const methods = useMethods();
  const materials = useOptions<any>("/reference-materials", (m) => m.name);
  const current = data?.find((s) => s.id === params.get("id")) ?? data?.[0];
  const fields: FormField[] = [
    { key: "name", label: t.common.name, required: true }, { key: "unit", label: t.common.unit },
    { key: "equipmentId", label: T.equipment, type: "select", options: equipment.options }, { key: "methodTemplateId", label: T.method, type: "select", options: methods.options }, { key: "referenceMaterialId", label: T.material, type: "select", options: materials.options },
    { key: "baselineCount", label: T.baseline, type: "integer", initial: "10", required: true }, { key: "centerValue", label: T.centerValue, type: "number", hint: T.autoHint }, { key: "sdValue", label: T.sdValue, type: "number", hint: T.autoHint },
    { key: "rules", label: T.rules, type: "multi", required: true, options: RULES, initial: RULES.map((r) => r.value) },
  ];
  const submit = async (b: Record<string, any>) => {
    const body = { ...b, equipmentId: b.equipmentId || null, methodTemplateId: b.methodTemplateId || null, referenceMaterialId: b.referenceMaterialId || null };
    const s = dialog === "edit" ? await api.put(`/control-series/${current.id}`, body) : await api.post("/control-series", body);
    toast.success(t.common.saved);
    setParams({ id: s.id }, { replace: true });
    reload();
  };
  const add = can.write && <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setDialog("new")}>{T.add}</Button>;
  return (
    <Page title={T.title} lead={T.lead} actions={add}>
      {error && <Alert>{error}</Alert>}
      {!data ? !error && <SkeletonRows rows={8} /> : !data.length ? <Card><EmptyState title={T.empty} hint={T.emptyHint} action={add} /></Card> : (
        <div className="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
          <nav aria-label={T.title} className="scroll-thin max-h-[240px] space-y-1 overflow-y-auto rounded-xl border border-line bg-surface p-2 lg:max-h-[70vh]">{data.map((s) => <SeriesItem key={s.id} s={s} active={s.id === current.id} onSelect={() => setParams({ id: s.id }, { replace: true })} />)}</nav>
          <SeriesView key={current.id} s={current} reload={reload} onEdit={() => setDialog("edit")} />
        </div>
      )}
      {dialog && <FormDialog title={dialog === "edit" ? T.editTitle : T.add} fields={fields} row={dialog === "edit" ? current : null} onClose={() => setDialog(null)} onSave={submit} />}
    </Page>
  );
}
