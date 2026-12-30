import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FormDialog } from "../components/ResourcePage";
import { StatusBadge, labelOf } from "../components/status";
import { Button, type Column, DataTable, Page, Select } from "../components/ui/index";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { date, isoDate } from "../lib/format";
import { useEquipmentOptions, useOptions } from "../lib/lookups";
import { useApi } from "../lib/useApi";

const T = t.cases;
export const caseColumns: Column<any>[] = [
  { header: t.common.code, value: (c) => c.number, mono: true }, { header: T.openedAt, value: (c) => isoDate(c.openedAt), cell: (c) => date(c.openedAt), mono: true }, { header: T.source, value: (c) => T.sources[c.source] ?? c.source },
  { header: T.description, value: (c) => c.description, cell: (c) => <span className="font-medium">{c.description}</span> }, { header: T.equipment, value: (c) => c.equipment?.name ?? "", exportOnly: true },
  { header: T.affected, value: (c) => c.impactCount, cell: (c) => <>{c.impactCount}{c.undecided > 0 && <span className="text-bad"> ({c.undecided} {T.undecided})</span>}</>, mono: true },
  { header: T.closedAt, value: (c) => isoDate(c.closedAt), exportOnly: true }, { header: T.conclusion, value: (c) => c.conclusion, exportOnly: true }, { header: t.common.status, value: (c) => labelOf(c.status), cell: (c) => <StatusBadge code={c.status} /> },
];

export default function NonconformitiesPage() {
  const can = useCan();
  const navigate = useNavigate();
  const { data, error, loading, reload } = useApi<any[]>("/nonconformities");
  const equipment = useEquipmentOptions();
  const materials = useOptions<any>("/reference-materials", (m) => [m.name, m.lotNo].filter(Boolean).join(" · "));
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const status = params.get("status") ?? "";
  const rows = useMemo(() => data?.filter((c) => !status || c.status === status) ?? null, [data, status]);
  const add = can.write && <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>{T.add}</Button>;
  return (
    <Page title={T.title} lead={T.lead} actions={add}>
      <DataTable rows={rows} columns={caseColumns} error={error} loading={loading} onRetry={reload} href={(c) => `/nonconformities/${c.id}`} exportName={T.title} empty={{ title: T.empty, hint: T.emptyHint }}
        toolbar={<Select aria-label={t.common.status} className="w-auto" value={status} onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {}, { replace: true })} placeholder={`${t.common.status}: ${t.common.all.toLowerCase()}`} options={["OPEN", "ASSESSING", "CLOSED"].map((s) => ({ value: s, label: labelOf(s) }))} />} />
      {adding && (
        <FormDialog
          title={T.add} onClose={() => setAdding(false)}
          fields={[
            { key: "source", label: T.source, type: "select", required: true, initial: "EQUIPMENT", options: Object.entries(T.sources).map(([value, label]) => ({ value, label })) },
            { key: "equipmentId", label: T.equipment, type: "select", options: equipment.options, show: (f) => f.source !== "REFERENCE_MATERIAL" }, { key: "sourceId", label: T.material, type: "select", required: true, options: materials.options, show: (f) => f.source === "REFERENCE_MATERIAL" },
            { key: "description", label: T.description, type: "textarea", required: true }, { key: "lastGoodAt", label: T.lastGood, type: "date", hint: T.lastGoodHint, wide: true },
          ]}
          onSave={async ({ lastGoodAt, ...b }) => { const c = await api.post("/nonconformities", { ...b, ...(lastGoodAt ? { lastGoodAt } : {}) }); navigate(`/nonconformities/${c.id}`); }}
        />
      )}
    </Page>
  );
}
