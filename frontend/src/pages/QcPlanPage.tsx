import { ClipboardCheck, History } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { dueState } from "@shared/index";
import { FormDialog, ResourcePage } from "../components/ResourcePage";
import { SimpleTable } from "../components/SimpleTable";
import { StatusBadge, StatusRing, labelOf } from "../components/status";
import { Alert, Badge, Button, Dialog } from "../components/ui/index";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { date, isoDate, today } from "../lib/format";
import { useOptions, usePeople, useSettings } from "../lib/lookups";

const T = t.qc;
const conclusions = ["QONIQARLI", "SHUBHALI", "QONIQARSIZ"].map((value) => ({ value, label: labelOf(value) }));

function ActivityDialog({ plan, onClose, onSaved }: { plan: any; onClose: () => void; onSaved: () => void }) {
  const series = useOptions<any>("/control-series", (s) => s.name);
  const tests = useOptions<any>("/proficiency", (p) => `${p.number}, ${p.analyte || p.scheme}`);
  return (
    <FormDialog
      title={T.doneTitle} description={plan.subject} onClose={onClose}
      fields={[
        { key: "date", label: t.common.date, type: "date", initial: today(), required: true }, { key: "conclusion", label: T.conclusion, type: "select", options: conclusions, required: true }, { key: "result", label: T.result, type: "textarea" },
        { key: "controlSeriesId", label: T.series, type: "select", options: series.options, show: () => plan.method === "NAZORAT_KARTASI" }, { key: "proficiencyTestId", label: T.pt, type: "select", options: tests.options, show: () => plan.method === "PT" },
      ]}
      extra={(f) => (f.conclusion === "QONIQARSIZ" ? <Alert tone="warn">{T.badHint}</Alert> : null)}
      onSave={async (b) => { await api.post(`/qc-plan/${plan.id}/activities`, b); toast.success(t.common.saved); onSaved(); }}
    />
  );
}

export default function QcPlanPage() {
  const can = useCan();
  const people = usePeople();
  const { data: settings } = useSettings();
  const [doing, setDoing] = useState<{ plan: any; reload: () => void } | null>(null);
  const [history, setHistory] = useState<any | null>(null);
  const person = (id: string) => people.rows.find((p) => p.id === id)?.fullName ?? "";
  return (
    <>
      <ResourcePage<any>
        title={T.title} lead={T.lead} path="/qc-plan" exportName={T.title} texts={{ add: T.add, editTitle: T.editTitle, empty: T.empty, emptyHint: T.emptyHint }} can={{ create: can.review, edit: can.review, remove: can.review }}
        columns={[
          { header: T.subject, value: (q) => q.subject, cell: (q) => <><span className="font-medium">{q.subject}</span>{!q.isActive && <Badge className="ml-2">{T.paused}</Badge>}</> }, { header: T.method, value: (q) => T.methods[q.method] ?? q.method }, { header: T.interval, value: (q) => q.intervalDays, mono: true }, { header: T.responsible, value: (q) => person(q.responsibleId) },
          { header: T.last, value: (q) => (q.activities[0] ? `${isoDate(q.activities[0].date)} ${labelOf(q.activities[0].conclusion)}` : ""), cell: (q) => (q.activities[0] ? <span className="inline-flex items-center gap-2"><StatusBadge code={q.activities[0].conclusion} /><span className="font-mono text-xs">{date(q.activities[0].date)}</span></span> : "—") },
          { header: T.next, value: (q) => isoDate(q.nextDueAt), cell: (q) => (q.isActive && q.nextDueAt ? <StatusRing due={q.nextDueAt} total={q.intervalDays} state={dueState([q.nextDueAt], settings?.reminderDays ?? [30, 7])} size={36} /> : "—") },
        ]}
        fields={[
          { key: "subject", label: T.subject, required: true, wide: true }, { key: "method", label: T.method, type: "select", required: true, initial: "NAZORAT_KARTASI", options: Object.entries(T.methods).map(([value, label]) => ({ value, label })) }, { key: "intervalDays", label: T.interval, type: "integer", required: true, initial: "90" },
          { key: "responsibleId", label: T.responsible, type: "select", options: people.options }, { key: "nextDueAt", label: T.next, type: "date", hint: T.nextHint }, { key: "isActive", label: T.active, type: "checkbox", initial: true }, { key: "notes", label: t.common.notes, type: "textarea" },
        ]}
        toBody={(b) => ({ ...b, responsibleId: b.responsibleId || null })}
        rowActions={(q, reload) => (
          <>
            {can.write && q.isActive && <Button size="sm" icon={<ClipboardCheck className="h-4 w-4" />} onClick={() => setDoing({ plan: q, reload })}>{T.done}</Button>}
            {q.activities.length > 0 && <Button variant="ghost" size="icon" aria-label={`${T.history}: ${q.subject}`} title={T.history} onClick={() => setHistory(q)}><History className="h-4 w-4" /></Button>}
          </>
        )}
      />
      {doing && <ActivityDialog plan={doing.plan} onSaved={doing.reload} onClose={() => setDoing(null)} />}
      {history && <Dialog open onClose={() => setHistory(null)} title={T.history} description={history.subject}><div className="pb-4"><SimpleTable text={[0, 1, 2, 3]} head={[t.common.date, T.conclusion, T.result, t.common.person]} rows={history.activities.map((a: any) => [date(a.date), <StatusBadge key="s" code={a.conclusion} />, a.result, person(a.performedById)])} /></div></Dialog>}
    </>
  );
}
