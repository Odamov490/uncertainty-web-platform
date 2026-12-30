import { FileUp } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ResourcePage } from "../components/ResourcePage";
import { SimpleTable } from "../components/SimpleTable";
import { StatusBadge, labelOf } from "../components/status";
import { Alert, Button, Card, Checkbox, type Column, Dialog, Field, Select } from "../components/ui/index";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { date, isoDate, num } from "../lib/format";
import { useEquipmentOptions, useMethods } from "../lib/lookups";
import { useSave } from "../lib/useSave";
import { readRows } from "../lib/xlsx";

const T = t.scope;
export const isCovered = (s: any) => s.methodTemplate?.verificationStatus === "VERIFIED";
const worst = (s: any) => ["BLOCKED", "RETIRED", "EXPIRED", "DUE_SOON", "ACTIVE"].find((x) => s.equipment.some((e: any) => e.status === x)) ?? "";
const FILTERS: Record<string, (s: any) => boolean> = {
  unverified: (s) => !isCovered(s),
  due: (s) => s.methodTemplate?.verificationStatus === "EXPIRED" || s.equipment.some((e: any) => e.status === "DUE_SOON" || e.status === "EXPIRED"),
  blocked: (s) => s.equipment.some((e: any) => e.status === "BLOCKED"),
};
/** Also used by the report, so the printed table equals the screen. */
export const scopeColumns: Column<any>[] = [
  { header: T.product, value: (s) => s.productGroup }, { header: T.indicator, value: (s) => s.indicatorName, cell: (s) => <span className="font-medium">{s.indicatorName}</span> },
  { header: T.norm, value: (s) => s.normDocText }, { header: T.method, value: (s) => s.methodDocText }, { header: T.template, value: (s) => s.methodTemplate?.name ?? "", exportOnly: true },
  { header: T.equipment, value: (s) => s.equipment.map((e: any) => [e.code, e.name].filter(Boolean).join(" ")).join("; "), exportOnly: true },
  { header: T.equipmentState, value: (s) => (worst(s) ? labelOf(worst(s)) : ""), cell: (s) => <StatusBadge code={worst(s)} /> },
  { header: T.verification, value: (s) => (s.methodTemplate ? labelOf(s.methodTemplate.verificationStatus) : T.noMethod), cell: (s) => (s.methodTemplate ? <StatusBadge code={s.methodTemplate.verificationStatus} /> : <span className="text-muted">{T.noMethod}</span>) },
  { header: T.verifiedAt, value: (s) => isoDate(s.methodTemplate?.lastVerifiedAt), cell: (s) => date(s.methodTemplate?.lastVerifiedAt) || "—", mono: true },
];
const IMPORT = [["indicatorName", T.indicator], ["productGroup", T.product], ["normDocText", T.norm], ["methodDocText", T.method], ["notes", t.common.notes]] as const;

function ImportDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [rows, setRows] = useState<string[][] | null>(null);
  const [header, setHeader] = useState(true);
  const [map, setMap] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const { busy, save } = useSave();
  const choose = async (file?: File) => {
    setRows(null);
    setMap({});
    setError("");
    if (!file) return;
    try {
      const r = await readRows(file);
      r.length ? setRows(r) : setError(T.emptyFile);
    } catch {
      setError(T.badFile);
    }
  };
  const width = Math.max(0, ...(rows ?? []).map((r) => r.length));
  const columns = Array.from({ length: width }, (_, i) => ({ value: String(i), label: (header && rows?.[0][i]) || `${i + 1}` }));
  const body = (rows ?? []).slice(header ? 1 : 0).map((r) => Object.fromEntries(IMPORT.map(([k]) => [k, map[k] ? r[Number(map[k])] ?? "" : ""]))).filter((r) => r.indicatorName);
  const run = async () => {
    if (!map.indicatorName) return setError(T.mapIndicator);
    let done: any;
    if (await save(async () => { done = await api.post("/scope-items/import", { rows: body }); }, t.common.saved)) {
      toast.success(`${done.added} ${T.added}${done.skipped ? `, ${done.skipped} ${T.skipped}` : ""}`);
      onSaved();
      onClose();
    }
  };
  return (
    <Dialog open size="lg" onClose={onClose} title={T.import} description={T.importHint} footer={<><Button onClick={onClose}>{t.common.cancel}</Button><Button variant="primary" loading={busy} disabled={!body.length} onClick={run}>{T.importRun}{body.length > 0 && ` (${body.length})`}</Button></>}>
      <div className="space-y-4 pb-2">
        <Field label={T.file}><input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => choose(e.target.files?.[0])} className="block w-full text-sm file:mr-3 file:min-h-[44px] file:rounded-lg file:border-0 file:bg-sunken file:px-4 file:font-medium file:text-ink" /></Field>
        {error && <Alert>{error}</Alert>}
        {rows && (
          <>
            <div className="flex flex-wrap items-center gap-4 text-sm"><Checkbox label={T.headerRow} checked={header} onChange={(e) => setHeader(e.target.checked)} /><span className="text-muted">{rows.length - (header ? 1 : 0)} {T.rowsFound}</span></div>
            <div className="grid gap-4 md:grid-cols-2">{IMPORT.map(([k, label], i) => <Field key={k} label={label} required={!i}><Select value={map[k] ?? ""} onChange={(e) => { setError(""); setMap({ ...map, [k]: e.target.value }); }} placeholder={i ? T.skipColumn : t.common.choose} options={columns} /></Field>)}</div>
            {body.length > 0 && <div><div className="mb-1 text-sm font-medium">{T.preview}</div><SimpleTable text={[0, 1, 2, 3, 4]} head={IMPORT.map(([, l]) => l)} rows={body.slice(0, 5).map((r) => IMPORT.map(([k]) => r[k]))} /></div>}
          </>
        )}
      </div>
    </Dialog>
  );
}

export default function ScopePage() {
  const can = useCan();
  const methods = useMethods();
  const equipment = useEquipmentOptions();
  const [filter, setFilter] = useState("");
  const [importing, setImporting] = useState(false);
  const [rows, setRows] = useState<any[] | null>(null);
  const [version, setVersion] = useState(0);
  const covered = rows?.filter(isCovered).length ?? 0;
  const share = rows?.length ? (covered / rows.length) * 100 : 0;
  const match = useMemo(() => FILTERS[filter], [filter]);
  return (
    <>
      <ResourcePage<any>
        key={version} title={T.title} lead={T.lead} path="/scope-items" exportName={T.title} filter={match} onLoaded={setRows}
        texts={{ add: T.add, editTitle: T.editTitle, empty: T.empty, emptyHint: T.emptyHint }} can={{ create: can.review, edit: can.review, remove: can.review }}
        headerActions={can.admin && <Button icon={<FileUp className="h-4 w-4" />} onClick={() => setImporting(true)}>{T.import}</Button>}
        toolbar={<Select aria-label={t.common.status} className="w-auto" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={`${t.common.status}: ${t.common.all.toLowerCase()}`} options={Object.entries(T.filters).map(([value, label]) => ({ value, label }))} />}
        columns={scopeColumns}
        fields={[
          { key: "indicatorName", label: T.indicator, required: true }, { key: "productGroup", label: T.product }, { key: "normDocText", label: T.norm }, { key: "methodDocText", label: T.method },
          { key: "methodTemplateId", label: T.template, type: "select", options: methods.options, wide: true }, { key: "equipmentIds", label: T.equipment, type: "multi", options: equipment.options }, { key: "notes", label: t.common.notes, type: "textarea" },
        ]}
        toRow={(s) => ({ ...s, equipmentIds: s.equipment.map((e: any) => e.id) })}
        toBody={(b) => ({ ...b, methodTemplateId: b.methodTemplateId || null })}
      >
        {rows && rows.length > 0 && (
          <Card>
            <div className="flex flex-wrap items-end justify-between gap-3"><div><div className="text-sm text-muted">{T.coverage}</div><div className="font-mono text-2xl font-semibold">{num(share, 0)} %</div></div><div className="text-sm text-muted">{covered} / {rows.length} {T.covered}. <Link to="/verification/method" className="text-primary underline">{t.nav.meVerification}</Link></div></div>
            <div className="mt-3 h-2.5 overflow-hidden rounded bg-sunken" role="img" aria-label={`${T.coverage}: ${num(share, 0)} %`}><div className="h-full rounded bg-primary" style={{ width: `${share}%` }} /></div>
          </Card>
        )}
      </ResourcePage>
      {importing && <ImportDialog onClose={() => setImporting(false)} onSaved={() => setVersion((v) => v + 1)} />}
    </>
  );
}
