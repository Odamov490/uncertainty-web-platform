import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { type BudgetSource, calcBudget } from "@shared/index";
import { MeasurementGrid } from "../components/MeasurementGrid";
import { SimpleTable } from "../components/SimpleTable";
import { ShareBars } from "../components/UncertaintyAnalysis";
import { StatusBadge } from "../components/status";
import { Alert, Button, DataTable, Dialog, Field, Input, Page, Select, ask } from "../components/ui/index";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { date, num, plain } from "../lib/format";
import { useMethods } from "../lib/lookups";
import { useApi } from "../lib/useApi";
import { useSave } from "../lib/useSave";

const T = t.budgets;
const blank = (): BudgetSource => ({ name: "", distribution: "normal", value: "", divisor: "", sensitivity: "" });

function BudgetDialog({ row, readOnly, onClose, onSaved }: { row: any | null; readOnly: boolean; onClose: () => void; onSaved: () => void }) {
  const methods = useMethods();
  const { busy, save } = useSave();
  const [f, setF] = useState({ methodTemplateId: row?.methodTemplateId ?? "", name: row?.name ?? "" });
  const [sources, setSources] = useState<BudgetSource[]>(row?.sources ?? [blank(), blank()]);
  const filled = sources.filter((s) => s.name.trim() || s.value.trim());
  const { result, problem } = useMemo(() => {
    if (!filled.length) return { result: null, problem: "" };
    try { return { result: calcBudget(filled), problem: "" }; } catch (e: any) { return { result: null, problem: e.message as string }; }
  }, [sources]);
  const submit = async () => {
    if (await save(async () => {
      if (!f.methodTemplateId || !f.name.trim()) throw new Error(`${!f.methodTemplateId ? T.method : t.common.name}: ${t.common.required}`);
      if (problem) throw new Error(problem);
      const body = { ...f, sources: filled };
      await (row ? api.put(`/uncertainty-budgets/${row.id}`, body) : api.post("/uncertainty-budgets", body));
    })) { onSaved(); onClose(); }
  };
  const unit = methods.rows.find((m) => m.id === f.methodTemplateId)?.resultUnit ?? "";
  return (
    <Dialog open size="lg" onClose={onClose} title={readOnly ? row.name : row ? T.editTitle : T.add} description={row?.approvedAt && !readOnly ? T.newVersion : undefined} footer={<><Button onClick={onClose}>{readOnly ? t.common.close : t.common.cancel}</Button>{!readOnly && <Button variant="primary" loading={busy} onClick={submit}>{t.common.save}</Button>}</>}>
      <div className="space-y-4 pb-2">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label={T.method} required><Select disabled={readOnly} value={f.methodTemplateId} onChange={(e) => setF({ ...f, methodTemplateId: e.target.value })} placeholder={t.common.choose} options={methods.options} /></Field>
          <Field label={t.common.name} required><Input disabled={readOnly} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        </div>
        <MeasurementGrid disabled={readOnly} rows={sources} onChange={setSources} blank={blank} columns={[
          { key: "name", label: T.source, text: true, width: 180 }, { key: "distribution", label: T.distribution, width: 170, options: Object.entries(T.distributions).map(([value, label]) => ({ value, label })) },
          { key: "value", label: T.value, width: 90 }, { key: "divisor", label: T.divisor, width: 90, placeholder: T.divisorAuto }, { key: "sensitivity", label: T.sensitivity, width: 100, placeholder: "1" },
        ]} />
        {problem && <Alert tone="warn">{problem}</Alert>}
        {result && (
          <>
            <SimpleTable head={[T.source, "u", T.sensitivity, T.contribution]} rows={result.rows.map((r) => [r.name, num(r.u, 5), plain(r.sensitivity), num(r.contribution, 5)])} />
            <div className="rounded-lg bg-sunken px-4 py-3 font-mono text-lg font-semibold">U = {num(result.U, 4)} {unit} <span className="text-sm font-normal text-muted">u_c = {num(result.uc, 5)}, k = {result.k}</span></div>
            <div><div className="mb-2 text-sm font-medium">{T.shares}</div><ShareBars rows={[...result.rows].sort((a, b) => b.sharePct - a.sharePct).map((r, i) => ({ name: r.name || String(i + 1), percent: r.sharePct }))} /></div>
          </>
        )}
      </div>
    </Dialog>
  );
}

export default function BudgetsPage() {
  const can = useCan();
  const { data, error, loading, reload } = useApi<any[]>("/uncertainty-budgets");
  const [dialog, setDialog] = useState<{ row: any | null; readOnly: boolean } | null>(null);
  const run = (work: Promise<unknown>, done: string) => work.then(() => { toast.success(done); reload(); }, (e) => toast.error(e.message));
  const remove = async (b: any) => (await ask({ title: t.common.deleteTitle, body: t.common.deleteBody, confirm: t.common.delete, danger: true })) !== null && run(api.del(`/uncertainty-budgets/${b.id}`), t.common.deleted);
  const add = can.write && <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setDialog({ row: null, readOnly: false })}>{T.add}</Button>;
  return (
    <Page title={T.title} lead={T.lead} actions={add}>
      <DataTable
        rows={data} error={error} loading={loading} onRetry={reload} exportName={T.title} empty={{ title: T.empty, hint: T.emptyHint, action: add }} onRowClick={(b) => setDialog({ row: b, readOnly: true })}
        columns={[
          { header: t.common.name, value: (b) => b.name, cell: (b) => <span className="font-medium">{b.name}</span> }, { header: T.method, value: (b) => b.methodTemplate?.name ?? "" }, { header: T.sources, value: (b) => b.sources.length, mono: true },
          { header: "u_c", value: (b) => b.result?.uc ?? null, cell: (b) => num(b.result?.uc, 5), mono: true }, { header: "U (k = 2)", value: (b) => b.result?.U ?? null, cell: (b) => num(b.result?.U, 4), mono: true }, { header: T.version, value: (b) => b.version, mono: true },
          { header: t.common.status, value: (b) => (b.approvedAt ? T.approvedAt : T.notApproved), cell: (b) => <StatusBadge code={b.approvedAt ? "APPROVED" : "DRAFT"} label={b.approvedAt ? `${T.approvedAt}: ${date(b.approvedAt)}` : T.notApproved} /> },
        ]}
        actions={can.write ? (b) => (
          <>
            {can.review && !b.approvedAt && <Button size="sm" icon={<Check className="h-4 w-4" />} onClick={() => run(api.post(`/uncertainty-budgets/${b.id}/approve`), T.approvedAt)}>{T.approve}</Button>}
            <Button variant="ghost" size="icon" aria-label={`${t.common.edit}: ${b.name}`} onClick={() => setDialog({ row: b, readOnly: false })}><Pencil className="h-4 w-4" /></Button>
            {can.review && <Button variant="ghost" size="icon" aria-label={`${t.common.delete}: ${b.name}`} onClick={() => remove(b)}><Trash2 className="h-4 w-4" /></Button>}
          </>
        ) : undefined}
      />
      {dialog && <BudgetDialog {...dialog} onClose={() => setDialog(null)} onSaved={reload} />}
    </Page>
  );
}
