import { FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmationDialog, attachmentUrl } from "../components/ConfirmationDialog";
import { StatusBadge, labelOf } from "../components/status";
import { Button, type Column, DataTable, Page, ask } from "../components/ui/index";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { date, isoDate } from "../lib/format";
import { useSettings } from "../lib/lookups";
import { useApi } from "../lib/useApi";

const T = t.confirmations;

export function ConfirmationsTable({ equipmentId, rows, error, loading, reload, adding, setAdding }: { equipmentId?: string; rows: any[] | null; error?: string; loading?: boolean; reload: () => void; adding: boolean; setAdding: (v: boolean) => void }) {
  const can = useCan();
  const { data: settings } = useSettings();
  const [editing, setEditing] = useState<any | null>(null);
  const typeName = (code: string) => settings?.confirmationTypes.find((x) => x.code === code)?.name ?? code;
  const remove = async (r: any) => {
    if ((await ask({ title: t.common.deleteTitle, body: t.common.deleteBody, confirm: t.common.delete, danger: true })) === null) return;
    await api.del(`/metrological-records/${r.id}`).then(() => { toast.success(t.common.deleted); reload(); }, (e) => toast.error(e.message));
  };
  const columns: Column<any>[] = [
    ...(equipmentId ? [] : [{ header: T.equipment, value: (r: any) => r.equipment?.name, cell: (r: any) => <span className="font-medium">{r.equipment?.name}</span> } as Column<any>]),
    { header: T.type, value: (r) => typeName(r.typeCode) },
    { header: T.certificateNo, value: (r) => r.certificateNo, mono: true },
    { header: T.performedBy, value: (r) => r.performedBy },
    { header: T.performedAt, value: (r) => isoDate(r.performedAt), cell: (r) => date(r.performedAt), mono: true },
    { header: T.validUntil, value: (r) => isoDate(r.validUntil), cell: (r) => date(r.validUntil), mono: true },
    { header: T.conformity, value: (r) => labelOf(r.conformity), cell: (r) => <StatusBadge code={r.conformity} /> },
  ];
  return (
    <>
      <DataTable
        rows={rows} columns={columns} loading={loading} error={error} onRetry={reload} exportName={equipmentId ? undefined : T.title} searchable={!equipmentId}
        empty={{ title: equipmentId ? t.equipment.noRecords : T.empty, hint: equipmentId ? t.equipment.noRecordsHint : T.emptyHint, action: can.review && <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>{T.add}</Button> }}
        actions={(r) => (
          <>
            {r.hasAttachment && <Button asChild variant="ghost" size="icon"><a href={attachmentUrl(r.id)} target="_blank" rel="noreferrer" aria-label={T.openFile} title={r.attachmentName}><FileText className="h-4 w-4" /></a></Button>}
            {can.review && <Button variant="ghost" size="icon" aria-label={t.common.edit} onClick={() => setEditing(r)}><Pencil className="h-4 w-4" /></Button>}
            {can.review && <Button variant="ghost" size="icon" aria-label={t.common.delete} onClick={() => remove(r)}><Trash2 className="h-4 w-4" /></Button>}
          </>
        )}
      />
      {(adding || editing) && <ConfirmationDialog row={editing} equipmentId={equipmentId} onClose={() => { setAdding(false); setEditing(null); }} onSaved={reload} />}
    </>
  );
}

export default function ConfirmationsPage() {
  const can = useCan();
  const { data, error, loading, reload } = useApi<any[]>("/metrological-records");
  const [adding, setAdding] = useState(false);
  return (
    <Page title={T.title} lead={T.lead} actions={can.review && <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>{T.add}</Button>}>
      <ConfirmationsTable rows={data} error={error} loading={loading} reload={reload} adding={adding} setAdding={setAdding} />
    </Page>
  );
}
