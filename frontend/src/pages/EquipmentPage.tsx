import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { type FormField, FormDialog, ResourcePage } from "../components/ResourcePage";
import { StatusBadge, StatusRing, labelOf } from "../components/status";
import { type Column, Select } from "../components/ui/index";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { date, isoDate } from "../lib/format";
import { useOptions, usePeople } from "../lib/lookups";
import { dueState } from "@shared/index";

const T = t.equipment;
const options = (map: Record<string, string>) => Object.entries(map).map(([value, label]) => ({ value, label }));

export const nearestDue = (e: any): string | null => [e.validUntil, e.nextVerificationDue].filter(Boolean).sort()[0] ?? null;

export function useEquipmentFields(): FormField[] {
  const people = usePeople();
  const rooms = useOptions<{ id: string; name: string }>("/locations", (l) => l.name);
  return [
    { key: "name", label: T.name, required: true, wide: true },
    { key: "code", label: T.code, mono: true },
    { key: "category", label: T.category, type: "select", options: options(T.categories), initial: "MEASURING_INSTRUMENT", required: true },
    { key: "manufacturer", label: T.manufacturer },
    { key: "type", label: T.model },
    { key: "serialNumber", label: T.serial, mono: true },
    { key: "param", label: T.param, hint: T.paramHint, mono: true },
    { key: "range", label: T.range },
    { key: "unit", label: T.unit },
    { key: "error", label: T.error, mono: true, initial: "0" },
    { key: "mode", label: T.errorMode, type: "select", options: [{ value: "abs", label: T.absolute }, { value: "pct", label: T.percent }], initial: "abs", required: true },
    { key: "resolution", label: T.resolution, mono: true },
    { key: "verificationIntervalDays", label: T.interval, type: "integer", initial: "365", required: true },
    { key: "locationId", label: T.location, type: "select", options: rooms.options },
    { key: "responsibleId", label: T.responsible, type: "select", options: people.options },
    { key: "commissionedAt", label: T.commissioned, type: "date" },
    { key: "stateControl", label: T.stateControl, type: "checkbox" },
    { key: "notes", label: t.common.notes, type: "textarea" },
  ];
}

export function EquipmentDialog({ row, onClose, onSave }: { row: any; onClose: () => void; onSave: (b: any) => Promise<void> }) {
  return <FormDialog title={T.editTitle} fields={useEquipmentFields()} row={row} onClose={onClose} onSave={onSave} />;
}

export default function EquipmentPage() {
  const can = useCan();
  const [params, setParams] = useSearchParams();
  const [category, setCategory] = useState("");
  const status = params.get("status") ?? "";
  const filter = useMemo(() => (e: any) => (!status || e.status === status) && (!category || e.category === category), [status, category]);
  const columns: Column<any>[] = [
    { header: T.name, value: (e) => e.name, cell: (e) => <><span className="font-medium">{e.name}</span>{e.type && <span className="block text-xs font-normal text-muted">{e.type}</span>}</> },
    { header: T.code, value: (e) => e.code, mono: true },
    { header: T.serial, value: (e) => e.serialNumber, mono: true },
    { header: T.category, value: (e) => T.categories[e.category], hideOnPhone: true, exportOnly: true },
    { header: T.model, value: (e) => e.type, exportOnly: true },
    { header: T.manufacturer, value: (e) => e.manufacturer, exportOnly: true },
    { header: T.range, value: (e) => [e.range, e.unit].filter(Boolean).join(" ") },
    { header: T.location, value: (e) => e.location?.name ?? "" },
    { header: T.responsible, value: (e) => e.responsible?.fullName ?? "", exportOnly: true },
    { header: T.certificate, value: (e) => e.certificateNo, exportOnly: true },
    { header: T.validUntil, value: (e) => (e.validUntil ? isoDate(e.validUntil) : ""), exportOnly: true },
    { header: T.nextVerification, value: (e) => (e.nextVerificationDue ? isoDate(e.nextVerificationDue) : ""), exportOnly: true },
    {
      header: T.nearest, value: (e) => (nearestDue(e) ? isoDate(nearestDue(e)) : ""),
      cell: (e) => nearestDue(e) ? <span className="inline-flex items-center gap-3"><StatusRing due={nearestDue(e)} state={e.status === "DUE_SOON" ? "DUE_SOON" : dueState([nearestDue(e)], [0])} size={36} /><span className="hidden font-mono xl:inline">{date(nearestDue(e))}</span></span> : "—",
    },
    { header: t.common.status, value: (e) => labelOf(e.status), cell: (e) => <StatusBadge code={e.status} /> },
  ];
  return (
    <ResourcePage
      title={T.title} lead={T.lead} path="/equipment" columns={columns} fields={useEquipmentFields()} filter={filter} exportName={T.title}
      texts={{ add: T.add, editTitle: T.editTitle, empty: T.empty, emptyHint: T.emptyHint }}
      can={{ create: can.review }} href={(e) => `/equipment/${e.id}`}
      toolbar={
        <>
          <Select aria-label={t.common.status} className="w-auto" value={status} onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {}, { replace: true })} placeholder={`${t.common.status}: ${t.common.all.toLowerCase()}`} options={["ACTIVE", "DUE_SOON", "EXPIRED", "BLOCKED", "RETIRED"].map((s) => ({ value: s, label: labelOf(s) }))} />
          <Select aria-label={T.category} className="w-auto" value={category} onChange={(e) => setCategory(e.target.value)} placeholder={`${T.category}: ${t.common.all.toLowerCase()}`} options={options(T.categories)} />
        </>
      }
    />
  );
}
