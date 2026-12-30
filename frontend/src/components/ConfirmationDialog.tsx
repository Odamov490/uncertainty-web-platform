import { Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { t } from "../i18n/uz";
import { API_URL, api } from "../lib/api";
import { today } from "../lib/format";
import { useEquipmentOptions, useSettings } from "../lib/lookups";
import { FormDialog } from "./ResourcePage";
import { Alert, Button, Field, Input, Skeleton } from "./ui/index";

const T = t.confirmations;
type Row = { point: string; correction: string; uncertainty: string };
const blank: Row = { point: "", correction: "", uncertainty: "" };

export const attachmentUrl = (id: string) => `${API_URL}/metrological-records/${id}/attachment`;

/** One confirmation record with its correction table and certificate file. */
export function ConfirmationDialog({ row, equipmentId, onClose, onSaved }: { row?: any | null; equipmentId?: string; onClose: () => void; onSaved: () => void }) {
  const equipment = useEquipmentOptions();
  const { data: settings } = useSettings();
  const [rows, setRows] = useState<Row[]>(row?.correction?.length ? row.correction : []);
  const [file, setFile] = useState<File | null>(null);
  const edit = (i: number, key: keyof Row, v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [key]: v } : x)));

  if (!settings) return <Skeleton className="fixed inset-x-0 bottom-0 z-40 h-1" />;
  return (
    <FormDialog
      title={row ? T.editTitle : T.add}
      row={row}
      onClose={onClose}
      fields={[
        { key: "equipmentId", label: T.equipment, type: "select", options: equipment.options, required: true, initial: equipmentId, lockedOnEdit: true, wide: true },
        { key: "typeCode", label: T.type, type: "select", options: settings.confirmationTypes.map((x) => ({ value: x.code, label: x.name })), required: true },
        { key: "conformity", label: T.conformity, type: "select", required: true, options: ["MUVOFIQ", "SHARTLI", "MUVOFIQ_EMAS"].map((x) => ({ value: x, label: t.status[x] })) },
        { key: "performedBy", label: T.performedBy },
        { key: "certificateNo", label: T.certificateNo, mono: true },
        { key: "performedAt", label: T.performedAt, type: "date", required: true, initial: today() },
        { key: "validUntil", label: T.validUntil, type: "date", hint: row ? undefined : T.validHint },
        { key: "notes", label: t.common.notes, type: "textarea" },
      ]}
      extra={(form) => (
        <div className="space-y-4">
          {form.conformity === "MUVOFIQ_EMAS" && row?.conformity !== "MUVOFIQ_EMAS" && <Alert tone="warn">{T.notConforming}</Alert>}
          <div>
            <div className="mb-1 flex items-center justify-between"><span className="text-sm font-medium">{T.correction}</span><Button size="sm" variant="ghost" icon={<Plus className="h-4 w-4" />} onClick={() => setRows([...rows, blank])}>{T.addRow}</Button></div>
            {rows.map((r, i) => (
              <div key={i} className="mb-2 grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
                <Input aria-label={`${T.point} ${i + 1}`} placeholder={T.point} className="font-mono" value={r.point} onChange={(e) => edit(i, "point", e.target.value)} />
                <Input aria-label={`${T.corr} ${i + 1}`} placeholder={T.corr} className="font-mono" value={r.correction} onChange={(e) => edit(i, "correction", e.target.value)} />
                <Input aria-label={`${T.unc} ${i + 1}`} placeholder={T.unc} className="font-mono" value={r.uncertainty} onChange={(e) => edit(i, "uncertainty", e.target.value)} />
                <Button size="icon" variant="ghost" aria-label={t.common.delete} onClick={() => setRows(rows.filter((_, j) => j !== i))}><X className="h-4 w-4" /></Button>
              </div>
            ))}
          </div>
          <Field label={T.file} hint={row?.attachmentName ? `${row.attachmentName}. ${T.fileHint}` : T.fileHint}>
            <Input type="file" accept=".pdf,.png,.jpg,.jpeg" className="py-2" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
        </div>
      )}
      onSave={async (b) => {
        const body: Record<string, any> = { ...b, correction: rows.filter((r) => r.point || r.correction || r.uncertainty) };
        // An empty date on a new record means "calculate it from the interval".
        if (!row && !body.validUntil) delete body.validUntil;
        const saved = row ? await api.put(`/metrological-records/${row.id}`, body) : await api.post("/metrological-records", body);
        if (file) {
          // The record is already saved: a failed upload must not make the person save it twice.
          await api.upload(`/metrological-records/${saved.id}/attachment`, file).catch((err) => toast.error(`${T.file}: ${err.message}`));
        }
        toast.success(t.common.saved);
        onSaved();
      }}
    />
  );
}
