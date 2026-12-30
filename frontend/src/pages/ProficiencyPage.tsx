import { ClipboardList, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { evaluateProficiency } from "@shared/index";
import { FormDialog, type FormField } from "../components/ResourcePage";
import { StatusBadge, labelOf } from "../components/status";
import { Alert, Button, DataTable, Page, ask } from "../components/ui/index";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { date, num, today } from "../lib/format";
import { useApi } from "../lib/useApi";

const T = t.pt;
const DATA = ["xLab", "xRef", "uLab", "uRef", "sigmaPt"] as const;
const score = (r: any) => [r.zPrime != null ? `z′ = ${num(r.zPrime, 2)}` : r.z != null && `z = ${num(r.z, 2)}`, r.en != null && `En = ${num(r.en, 2)}`].filter(Boolean).join("; ");
const fields: FormField[] = [
  { key: "provider", label: T.provider, required: true }, { key: "date", label: t.common.date, type: "date", initial: today(), required: true }, { key: "scheme", label: T.scheme }, { key: "round", label: T.round }, { key: "analyte", label: T.analyte }, { key: "methodStandard", label: T.method },
  { key: "xLab", label: T.xLab, required: true, mono: true }, { key: "xRef", label: T.xRef, required: true, mono: true }, { key: "sigmaPt", label: T.sigma, mono: true }, { key: "unit", label: t.common.unit }, { key: "uLab", label: T.uLab, mono: true }, { key: "uRef", label: T.uRef, mono: true },
];
function Preview({ form }: { form: any }) {
  if (!form.xLab?.trim() || !form.xRef?.trim()) return null;
  try {
    const r = evaluateProficiency(form);
    return <div className="rounded-lg bg-sunken px-4 py-3"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono font-semibold">{score(r)}</span><StatusBadge code={r.conclusion} /></div>{r.zPrime !== null && <p className="mt-1 text-xs text-muted">{T.zPrimeNote}</p>}</div>;
  } catch {
    return <Alert tone="info">{T.needScore}</Alert>;
  }
}

export default function ProficiencyPage() {
  const can = useCan();
  const navigate = useNavigate();
  const { data, error, loading, reload } = useApi<any[]>("/proficiency");
  const [adding, setAdding] = useState(false);
  const [action, setAction] = useState<any | null>(null);
  const remove = async (p: any) => {
    if ((await ask({ title: t.common.deleteTitle, body: t.common.deleteBody, confirm: t.common.delete, danger: true })) === null) return;
    await api.del(`/proficiency/${p.id}`).then(() => { toast.success(t.common.deleted); reload(); }, (e) => toast.error(e.message));
  };
  const openCase = (p: any) => api.post("/nonconformities", { source: "PT", sourceId: p.id, description: `${p.number}, ${p.analyte || p.scheme}: ${score(p.result)}, ${labelOf(p.conclusion).toLowerCase()}` }).then((c) => navigate(`/nonconformities/${c.id}`), (e) => toast.error(e.message));
  const add = can.write && <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>{T.add}</Button>;
  return (
    <Page title={T.title} lead={T.lead} actions={add}>
      <DataTable
        rows={data} error={error} loading={loading} onRetry={reload} exportName={t.nav.proficiency} empty={{ title: T.empty, hint: T.emptyHint, action: add }}
        columns={[
          { header: t.common.code, value: (p) => p.number, mono: true }, { header: t.common.date, value: (p) => p.date, cell: (p) => date(p.date), mono: true }, { header: T.provider, value: (p) => [p.provider, p.scheme, p.round].filter(Boolean).join(", ") }, { header: T.analyte, value: (p) => p.analyte, cell: (p) => <span className="font-medium">{p.analyte || "—"}</span> },
          { header: T.score, value: (p) => score(p.result), mono: true }, { header: T.assessment, value: (p) => labelOf(p.conclusion), cell: (p) => <StatusBadge code={p.conclusion} /> },
          { header: T.actionState, value: (p) => (p.actionStatus ? labelOf(p.actionStatus) : ""), cell: (p) => (p.actionStatus ? <StatusBadge code={p.actionStatus} /> : <span className="text-muted">{T.noAction}</span>) }, { header: T.action, value: (p) => p.correctiveAction, exportOnly: true },
        ]}
        actions={can.write ? (p) => (
          <>
            {p.actionStatus && <Button size="sm" icon={<ClipboardList className="h-4 w-4" />} onClick={() => setAction(p)}>{T.action}</Button>}
            {p.conclusion === "QONIQARSIZ" && <Button variant="ghost" size="icon" aria-label={`${T.openCase}: ${p.number}`} title={T.openCase} onClick={() => openCase(p)}><TriangleAlert className="h-4 w-4" /></Button>}
            {can.admin && <Button variant="ghost" size="icon" aria-label={`${t.common.delete}: ${p.number}`} title={t.common.delete} onClick={() => remove(p)}><Trash2 className="h-4 w-4" /></Button>}
          </>
        ) : undefined}
      />
      {adding && <FormDialog title={T.add} fields={fields} onClose={() => setAdding(false)} extra={(f) => <Preview form={f} />} onSave={async (b) => { const rest = Object.fromEntries(Object.entries(b).filter(([k]) => !(DATA as readonly string[]).includes(k))); await api.post("/proficiency", { ...rest, data: Object.fromEntries(DATA.map((k) => [k, b[k]])) }); toast.success(t.common.saved); reload(); }} />}
      {action && <FormDialog title={T.actionTitle} description={action.number} row={action} onClose={() => setAction(null)} fields={[{ key: "correctiveAction", label: T.action, type: "textarea", required: true }, { key: "actionStatus", label: T.actionState, type: "select", required: true, initial: "OCHIQ", options: ["OCHIQ", "BAJARILMOQDA", "YOPILDI"].map((value) => ({ value, label: labelOf(value) })) }]} onSave={async (b) => { await api.patch(`/proficiency/${action.id}`, b); toast.success(t.common.saved); reload(); }} />}
    </Page>
  );
}
