import { useMemo } from "react";
import { ResourcePage } from "../components/ResourcePage";
import { StatusBadge } from "../components/status";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { date, isoDate, today } from "../lib/format";
import { useEquipmentOptions, useMethods, usePeople } from "../lib/lookups";

const T = t.authorizations;
export default function AuthorizationsPage() {
  const can = useCan();
  const people = usePeople();
  const methods = useMethods();
  const equipment = useEquipmentOptions();
  const kind = (k: string) => (k === "METHOD" ? T.method : T.equipment);
  const fields = useMemo(() => [
    { key: "userId", label: t.common.person, type: "select" as const, required: true, options: people.options, wide: true },
    { key: "kind", label: T.kind, type: "select" as const, required: true, initial: "METHOD", options: [{ value: "METHOD", label: T.method }, { value: "EQUIPMENT", label: T.equipment }] },
    { key: "methodId", label: T.method, type: "select" as const, required: true, options: methods.options, show: (f: any) => f.kind === "METHOD" },
    { key: "equipmentId", label: T.equipment, type: "select" as const, required: true, options: equipment.options, show: (f: any) => f.kind === "EQUIPMENT" },
    { key: "grantedAt", label: T.granted, type: "date" as const, initial: today() },
    { key: "validUntil", label: T.validUntil, type: "date" as const, hint: T.unlimited },
    { key: "notes", label: t.common.notes, type: "textarea" as const },
  ], [people.options, methods.options, equipment.options]);
  return (
    <ResourcePage<any>
      title={T.title} lead={T.lead} path="/authorizations" exportName={T.title} fields={fields}
      texts={{ add: T.add, editTitle: T.editTitle, empty: T.empty, emptyHint: T.emptyHint }}
      can={{ create: can.review, edit: can.review, remove: can.review }}
      columns={[
        { header: t.common.person, value: (a) => a.user?.fullName, cell: (a) => <><span className="font-medium">{a.user?.fullName}</span><span className="block text-xs font-normal text-muted">{a.user?.category}</span></> },
        { header: T.kind, value: (a) => kind(a.kind) },
        { header: T.ref, value: (a) => a.refName },
        { header: T.granted, value: (a) => isoDate(a.grantedAt), cell: (a) => date(a.grantedAt), mono: true },
        { header: T.validUntil, value: (a) => isoDate(a.validUntil) || T.unlimited, cell: (a) => (a.validUntil ? date(a.validUntil) : T.unlimited) },
        { header: t.common.status, value: (a) => t.status[a.expired ? "EXPIRED" : "ACTIVE"], cell: (a) => <StatusBadge code={a.expired ? "EXPIRED" : "ACTIVE"} label={a.expired ? undefined : t.documents.active} /> },
      ]}
      toRow={(a) => ({ ...a, methodId: a.kind === "METHOD" ? a.refId : "", equipmentId: a.kind === "EQUIPMENT" ? a.refId : "" })}
      toBody={({ methodId, equipmentId, ...b }) => ({ ...b, refId: b.kind === "METHOD" ? methodId : equipmentId })}
    />
  );
}
