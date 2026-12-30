import { ExternalLink } from "lucide-react";
import { ResourcePage } from "../components/ResourcePage";
import { StatusBadge, labelOf } from "../components/status";
import { Button } from "../components/ui/index";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { date, isoDate } from "../lib/format";
import { useOptions } from "../lib/lookups";

const T = t.documents;
const label = (s: string) => (s === "ACTIVE" ? T.active : labelOf(s));

export default function NormativeDocumentsPage() {
  const can = useCan();
  const docs = useOptions<{ id: string; code: string }>("/normative-documents", (d) => d.code);
  return (
    <ResourcePage<any>
      title={T.title} lead={T.lead} path="/normative-documents" exportName={T.title}
      texts={{ add: T.add, editTitle: T.editTitle, empty: T.empty, emptyHint: T.emptyHint }}
      can={{ create: can.review, edit: can.review, remove: can.review }}
      rowActions={(d) => d.url && <Button asChild variant="ghost" size="icon"><a href={d.url} target="_blank" rel="noreferrer" aria-label={T.url}><ExternalLink className="h-4 w-4" /></a></Button>}
      columns={[
        { header: T.code, value: (d) => d.code, cell: (d) => <span className="font-medium">{d.code}</span> },
        { header: T.docTitle, value: (d) => d.title },
        { header: T.type, value: (d) => T.types[d.docType] },
        { header: T.from, value: (d) => isoDate(d.effectiveFrom), cell: (d) => date(d.effectiveFrom), mono: true },
        { header: T.replacedBy, value: (d) => d.replacedBy?.code ?? "" },
        { header: t.common.status, value: (d) => label(d.status), cell: (d) => <StatusBadge code={d.status} label={label(d.status)} /> },
      ]}
      fields={[
        { key: "code", label: T.code, required: true, hint: T.codeHint },
        { key: "docType", label: T.type, type: "select", required: true, initial: "GOST", options: Object.entries(T.types).map(([value, l]) => ({ value, label: l })) },
        { key: "title", label: T.docTitle, wide: true },
        { key: "effectiveFrom", label: T.from, type: "date" },
        { key: "status", label: t.common.status, type: "select", required: true, initial: "ACTIVE", options: ["ACTIVE", "CANCELLED", "REPLACED"].map((s) => ({ value: s, label: label(s) })) },
        { key: "cancelledAt", label: T.cancelledAt, type: "date", show: (f) => f.status !== "ACTIVE" },
        { key: "replacedById", label: T.replacedBy, type: "select", required: true, options: docs.options, show: (f) => f.status === "REPLACED" },
        { key: "url", label: T.url, wide: true, placeholder: "https://" },
        { key: "notes", label: t.common.notes, type: "textarea" },
      ]}
      // A document that is active again no longer has a replacement.
      toBody={(b) => (docs.reload(), b.status === "ACTIVE" ? { ...b, cancelledAt: "", replacedById: "" } : b)}
    />
  );
}
