import { useState } from "react";
import { type Column, DataTable, Select } from "../components/ui/index";
import { t } from "../i18n/uz";
import { dateTime } from "../lib/format";
import { useApi } from "../lib/useApi";

const T = t.audit;
const text = (v: unknown): string => (v === null || v === undefined || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));

/** `{status: {old, new}}` becomes "status: old → new"; other values are listed as they are. */
function describe(details: Record<string, any>): string {
  return Object.entries(details ?? {})
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => (v && typeof v === "object" && "old" in v && "new" in v ? `${k}: ${text(v.old)} → ${text(v.new)}` : `${k}: ${text(v)}`))
    .join("; ");
}

export function AuditPage() {
  const [entity, setEntity] = useState("");
  const { data, error, loading, reload } = useApi<any[]>(`/audit?pageSize=500${entity ? `&entityType=${entity}` : ""}`);
  const columns: Column<any>[] = [
    { header: T.when, value: (l) => l.createdAt, cell: (l) => <span className="whitespace-nowrap font-normal">{dateTime(l.createdAt)}</span> },
    { header: T.who, value: (l) => l.user?.fullName ?? T.system },
    { header: T.action, value: (l) => T.actions[l.action] ?? l.action },
    { header: T.entity, value: (l) => T.entities[l.entityType] ?? l.entityType },
    { header: T.details, value: (l) => describe(l.details), cell: (l) => <span className="line-clamp-3 break-words text-muted [overflow-wrap:anywhere]" title={describe(l.details)}>{describe(l.details) || "—"}</span> },
  ];
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{T.lead}</p>
      <DataTable
        rows={data} columns={columns} error={error} loading={loading} onRetry={reload} exportName={T.title} pageSize={50} empty={{ title: T.empty }}
        toolbar={<Select aria-label={T.entity} className="w-auto" value={entity} onChange={(e) => setEntity(e.target.value)} placeholder={`${T.entity}: ${t.common.all.toLowerCase()}`} options={Object.entries(T.entities).map(([value, label]) => ({ value, label }))} />}
      />
    </div>
  );
}
