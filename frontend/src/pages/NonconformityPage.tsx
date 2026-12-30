import { CheckCircle2, Pencil, Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ImpactList } from "../components/ImpactList";
import { PSection, PTable, PrintDocument } from "../components/PrintDocument";
import { FormDialog } from "../components/ResourcePage";
import { StatusBadge, labelOf } from "../components/status";
import { Alert, Button, Card, Facts, Field, Page, SkeletonRows, Textarea, ask } from "../components/ui/index";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { date } from "../lib/format";
import { useApi } from "../lib/useApi";
import { useSave } from "../lib/useSave";

const T = t.cases;
export default function NonconformityPage() {
  const { id } = useParams();
  const can = useCan();
  const { data: c, error, setData } = useApi(`/nonconformities/${id}`);
  const [conclusion, setConclusion] = useState("");
  const [editing, setEditing] = useState(false);
  const { busy, save } = useSave();
  useEffect(() => { if (c) setConclusion(c.conclusion); }, [c?.id, c?.conclusion]);
  if (!c) return <Page title={T.title}>{error ? <Alert>{error}</Alert> : <SkeletonRows />}</Page>;
  const editable = can.review && c.status !== "CLOSED";
  const ready = c.impacts.every((i: any) => i.decision && (i.decision === "TASIR_YOQ" || i.completedAt));
  const close = async () => {
    if ((await ask({ title: T.closeTitle, body: T.closeBody, confirm: T.close })) === null) return;
    save(async () => setData(await api.post(`/nonconformities/${id}/close`, { conclusion })));
  };
  const facts: Array<[string, React.ReactNode]> = [
    [T.source, T.sources[c.source]], [T.equipment, c.equipment && [c.equipment.code, c.equipment.name].filter(Boolean).join(" · ")], [T.lastGood, date(c.lastGoodAt)], [T.openedAt, [date(c.openedAt), c.openedBy].filter(Boolean).join(", ")],
    ...(c.closedAt ? [[T.closedAt, [date(c.closedAt), c.closedBy].filter(Boolean).join(", ")] as [string, string]] : []),
  ];
  return (
    <>
      <Page
        title={<span className="flex flex-wrap items-center gap-3"><span className="font-mono">{c.number}</span><StatusBadge code={c.status} /></span>} lead={c.description}
        actions={<><Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>{t.common.print}</Button>{editable && <Button variant="primary" icon={<CheckCircle2 className="h-4 w-4" />} loading={busy} disabled={!ready || conclusion.trim().length < 3} title={ready ? undefined : T.closeBlocked} onClick={close}>{T.close}</Button>}</>}
      >
        <Card title={t.common.details} actions={editable && <Button size="sm" variant="ghost" icon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(true)}>{t.common.edit}</Button>}>
          <Facts items={facts} className="lg:grid-cols-4" />
          {c.equipment && <Link to={`/equipment/${c.equipment.id}`} className="mt-3 inline-block text-sm text-primary underline">{t.equipment.passport}</Link>}
        </Card>
        <Card title={`${T.affected} (${c.impacts.length})`}>
          {editable && c.impacts.length > 0 && <p className="mb-3 text-sm text-muted">{T.impactLead}</p>}
          <ImpactList caseId={c.id} items={c.impacts} editable={editable} onChange={setData} />
        </Card>
        <Card title={T.conclusion}>
          {editable ? (
            <div className="space-y-3">
              <Field label={T.conclusion}><Textarea value={conclusion} onChange={(e) => setConclusion(e.target.value)} /></Field>
              <Button loading={busy} disabled={conclusion === c.conclusion} onClick={() => save(async () => setData(await api.put(`/nonconformities/${id}`, { conclusion })))}>{T.saveConclusion}</Button>
              {!ready && <p className="text-sm text-muted">{T.closeBlocked}</p>}
            </div>
          ) : <p className="text-sm">{c.conclusion || "—"}</p>}
        </Card>
        {editing && <FormDialog title={c.number} row={c} onClose={() => setEditing(false)} fields={[{ key: "description", label: T.description, type: "textarea", required: true }, { key: "lastGoodAt", label: T.lastGood, type: "date", hint: T.lastGoodHint, wide: true }]} onSave={async (b) => { setData(await api.put(`/nonconformities/${id}`, b)); toast.success(t.common.saved); }} />}
      </Page>
      <PrintDocument kind="NONCONFORMITY" title={T.print} number={c.number} date={c.openedAt} facts={[[T.description, c.description], ...facts, [t.common.status, labelOf(c.status)]]} signatures={[{ role: T.closedBy, name: c.closedBy ?? "" }]}>
        <PSection title={`${T.affected} (${c.impacts.length})`}><PTable head={["№", t.reports.document, t.common.date, T.decision, T.comment, T.completedAt]} rows={c.impacts.map((i: any, n: number) => [n + 1, `${i.targetNumber} (${T.types[i.targetType] ?? i.targetType})`, date(i.targetDate), i.decision ? T.decisions[i.decision] : T.undecided, i.comment, date(i.completedAt)])} /></PSection>
        <PSection title={T.conclusion}><p>{c.conclusion || "—"}</p></PSection>
      </PrintDocument>
    </>
  );
}
