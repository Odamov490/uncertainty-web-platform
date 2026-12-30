import { Copy, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { validateFormula } from "@shared/index";
import { FormulaEditor } from "../components/FormulaEditor";
import { StatusBadge, labelOf } from "../components/status";
import { Alert, Badge, Button, DataTable, Dialog, Field, Input, Page, Select, Textarea, ask } from "../components/ui/index";
import { useAuth, useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { date, isoDate } from "../lib/format";
import { useEquipmentOptions, useOptions } from "../lib/lookups";
import { useApi } from "../lib/useApi";
import { useSave } from "../lib/useSave";

const T = t.methods;
const TEXTS = ["name", "description", "normStd", "methodStd", "resultSymbol", "resultUnit", "formula", "normMin", "normMax"] as const;

function MethodDialog({ row, copy, onClose, onSaved }: { row: any | null; copy: boolean; onClose: () => void; onSaved: () => void }) {
  const equipment = useEquipmentOptions();
  const documents = useOptions<any>("/normative-documents", (d) => d.code);
  const { busy, save } = useSave();
  const [f, setF] = useState<Record<string, string>>(() => ({ ...Object.fromEntries(TEXTS.map((k) => [k, row?.[k] ?? ""])), ...(copy ? { name: `${row.name} (${T.copyOf})` } : {}) }));
  const [vars, setVars] = useState<string>((row?.variables ?? ["x"]).join(", "));
  const [map, setMap] = useState<Record<string, string>>(row?.equipmentMap ?? {});
  const [failure, setFailure] = useState("");
  const variables = [...new Set(vars.split(/[,;\s]+/).filter(Boolean))];
  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }));
  const input = (k: (typeof TEXTS)[number], label: string, props: object = {}) => <Field label={label}><Input value={f[k]} onChange={(e) => set(k, e.target.value)} {...props} /></Field>;
  const docId = (code: string) => documents.rows.find((d) => d.code === code.trim())?.id ?? "";
  const submit = async () => {
    const check = validateFormula(f.formula, variables);
    if (!f.name.trim() || !f.resultSymbol.trim()) return setFailure(`${!f.name.trim() ? t.common.name : t.calc.symbol}: ${t.common.required}`);
    if (!check.ok) return setFailure(check.error ?? t.calc.needFormula);
    const body: any = { ...f, variables, equipmentMap: Object.fromEntries(Object.entries(map).filter(([v, id]) => id && variables.includes(v))), normDocumentId: docId(f.normStd), methodDocumentId: docId(f.methodStd) };
    if (copy) for (const k of ["defaultMeta", "defaultEquipment", "defaultRows", "defaultCorrelations"]) body[k] = row[k];
    if (await save(() => (row && !copy ? api.put(`/templates/${row.id}`, body) : api.post("/templates", { ...body, key: `m_${Date.now().toString(36)}` })))) {
      onSaved();
      onClose();
    }
  };
  return (
    <Dialog open size="lg" onClose={onClose} title={row && !copy ? T.editTitle : T.add} footer={<><Button onClick={onClose}>{t.common.cancel}</Button><Button variant="primary" loading={busy} onClick={submit}>{t.common.save}</Button></>}>
      <div className="space-y-4 pb-2">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label={t.common.name} required className="md:col-span-2"><Input value={f.name} onChange={(e) => set("name", e.target.value)} /></Field>
          {input("methodStd", t.calc.method, { list: "method-docs" })}{input("normStd", t.calc.norm, { list: "method-docs" })}
          <datalist id="method-docs">{documents.rows.map((d) => <option key={d.id} value={d.code} />)}</datalist>
        </div>
        <div className="grid gap-4 md:grid-cols-[1fr_1fr_2fr]">{input("resultSymbol", t.calc.symbol, { className: "formula" })}{input("resultUnit", t.calc.unit)}<Field label={t.calc.variables} hint={t.calc.variablesHint}><Input className="formula" value={vars} onChange={(e) => setVars(e.target.value)} /></Field></div>
        <FormulaEditor symbol={f.resultSymbol} formula={f.formula} variables={variables} onChange={(v) => set("formula", v)} />
        {row && !copy && row.verificationStatus === "VERIFIED" && f.formula !== row.formula && <Alert tone="warn">{T.formulaWarning}</Alert>}
        <div className="grid gap-4 md:grid-cols-2">{input("normMin", t.calc.normFrom, { inputMode: "decimal", className: "font-mono" })}{input("normMax", t.calc.normTo, { inputMode: "decimal", className: "font-mono" })}</div>
        <fieldset><legend className="text-sm font-medium">{T.mapping}</legend><p className="mb-2 text-xs text-muted">{T.mappingHint}</p>
          <div className="space-y-2">{variables.map((v) => <div key={v} className="grid grid-cols-[72px_1fr] items-center gap-3"><span className="formula font-semibold">{v}</span><Select aria-label={`${v}: ${T.mapping}`} value={map[v] ?? ""} onChange={(e) => setMap({ ...map, [v]: e.target.value })} placeholder={t.common.none} options={equipment.options} /></div>)}</div>
        </fieldset>
        <Field label={T.description}><Textarea value={f.description} onChange={(e) => set("description", e.target.value)} /></Field>
        {failure && <Alert>{failure}</Alert>}
      </div>
    </Dialog>
  );
}

export default function MethodsPage() {
  const can = useCan();
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi<any[]>("/templates");
  const [dialog, setDialog] = useState<{ row: any | null; copy: boolean } | null>(null);
  const remove = async (m: any) => {
    if ((await ask({ title: t.common.deleteTitle, body: t.common.deleteBody, confirm: t.common.delete, danger: true })) === null) return;
    await api.del(`/templates/${m.id}`).then(() => { toast.success(t.common.deleted); reload(); }, (e) => toast.error(e.message));
  };
  const add = can.write && <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setDialog({ row: null, copy: false })}>{T.add}</Button>;
  return (
    <Page title={T.title} lead={T.lead} actions={add}>
      <DataTable
        rows={data} error={error} loading={loading} onRetry={reload} exportName={T.title} empty={{ title: T.empty, hint: T.emptyHint, action: add }}
        columns={[
          { header: t.common.name, value: (m) => m.name, cell: (m) => <><span className="font-medium">{m.name}</span>{m.isSystem && <Badge className="ml-2">{T.system}</Badge>}{m.methodStd && <span className="block text-xs font-normal text-muted">{m.methodStd}</span>}</> },
          { header: t.calc.method, value: (m) => m.methodStd, exportOnly: true }, { header: t.calc.norm, value: (m) => m.normStd, exportOnly: true },
          { header: T.formula, value: (m) => `${m.resultSymbol} = ${m.formula}`, cell: (m) => <span className="formula">{m.resultSymbol} = {m.formula}</span> },
          { header: t.calc.unit, value: (m) => m.resultUnit }, { header: T.lastVerified, value: (m) => isoDate(m.lastVerifiedAt), cell: (m) => date(m.lastVerifiedAt) || "—", mono: true },
          { header: t.common.status, value: (m) => labelOf(m.verificationStatus), cell: (m) => <StatusBadge code={m.verificationStatus} /> },
        ]}
        actions={can.write ? (m) => (
          <>
            <Button asChild variant="ghost" size="icon"><Link to={`/verification/method/new?methodId=${m.id}`} aria-label={`${T.verify}: ${m.name}`} title={T.verify}><ShieldCheck className="h-4 w-4" /></Link></Button>
            {!m.isSystem && (can.review || m.ownerId === user?.id) && <Button variant="ghost" size="icon" aria-label={`${t.common.edit}: ${m.name}`} title={t.common.edit} onClick={() => setDialog({ row: m, copy: false })}><Pencil className="h-4 w-4" /></Button>}
            <Button variant="ghost" size="icon" aria-label={`${t.actions.duplicate}: ${m.name}`} title={m.isSystem ? T.systemHint : t.actions.duplicate} onClick={() => setDialog({ row: m, copy: true })}><Copy className="h-4 w-4" /></Button>
            {!m.isSystem && can.admin && <Button variant="ghost" size="icon" aria-label={`${t.common.delete}: ${m.name}`} title={t.common.delete} onClick={() => remove(m)}><Trash2 className="h-4 w-4" /></Button>}
          </>
        ) : undefined}
      />
      {dialog && <MethodDialog {...dialog} onClose={() => setDialog(null)} onSaved={reload} />}
    </Page>
  );
}
