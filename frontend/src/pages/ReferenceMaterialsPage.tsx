import { ResourcePage } from "../components/ResourcePage";
import { StatusBadge, StatusRing, labelOf } from "../components/status";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { date, isoDate } from "../lib/format";

const T = t.materials;
const state = (m: any) => (m.status === "DEPLETED" ? "DEPLETED" : m.dueState);

export default function ReferenceMaterialsPage() {
  const can = useCan();
  return (
    <ResourcePage<any>
      title={T.title} lead={T.lead} path="/reference-materials" exportName={T.title}
      texts={{ add: T.add, editTitle: T.editTitle, empty: T.empty, emptyHint: T.emptyHint }}
      can={{ create: can.review, edit: can.review, remove: can.review }}
      columns={[
        { header: t.common.name, value: (m) => m.name, cell: (m) => <><span className="font-medium">{m.name}</span><span className="block text-xs font-normal text-muted">{T.kinds[m.kind]}</span></> },
        { header: T.kind, value: (m) => T.kinds[m.kind], exportOnly: true },
        { header: T.lot, value: (m) => m.lotNo, mono: true },
        { header: T.certificate, value: (m) => m.certificateNo, mono: true },
        { header: T.producer, value: (m) => m.producer, exportOnly: true },
        { header: T.value, value: (m) => m.certifiedValue && `${m.certifiedValue}${m.expandedUncertainty ? ` ± ${m.expandedUncertainty}` : ""} ${m.unit}`, mono: true },
        { header: T.k, value: (m) => m.k, exportOnly: true },
        { header: T.quantity, value: (m) => m.quantityRemaining },
        { header: T.storage, value: (m) => m.storageNote, exportOnly: true },
        { header: T.validUntil, value: (m) => isoDate(m.validUntil), cell: (m) => m.validUntil ? <span className="inline-flex items-center gap-3"><StatusRing due={m.validUntil} state={m.dueState} size={36} /><span className="hidden font-mono xl:inline">{date(m.validUntil)}</span></span> : "—" },
        { header: t.common.status, value: (m) => labelOf(state(m)), cell: (m) => <StatusBadge code={state(m)} /> },
      ]}
      fields={[
        { key: "name", label: t.common.name, required: true, wide: true },
        { key: "kind", label: T.kind, type: "select", required: true, initial: "CRM", options: Object.entries(T.kinds).map(([value, label]) => ({ value, label })) },
        { key: "producer", label: T.producer },
        { key: "lotNo", label: T.lot, mono: true },
        { key: "certificateNo", label: T.certificate, mono: true },
        { key: "certifiedValue", label: T.value, mono: true },
        { key: "unit", label: t.common.unit },
        { key: "expandedUncertainty", label: T.U, mono: true },
        { key: "k", label: T.k, mono: true, initial: "2" },
        { key: "validUntil", label: T.validUntil, type: "date" },
        { key: "quantityRemaining", label: T.quantity },
        { key: "storageNote", label: T.storage, wide: true },
        { key: "depleted", label: T.depleted, type: "checkbox" },
      ]}
      toRow={(m) => ({ ...m, depleted: m.status === "DEPLETED" })}
      toBody={({ depleted, ...b }) => ({ ...b, status: depleted ? "DEPLETED" : "ACTIVE" })}
    />
  );
}
