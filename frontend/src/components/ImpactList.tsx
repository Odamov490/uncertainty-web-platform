import { useState } from "react";
import { Link } from "react-router-dom";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { date, isoDate } from "../lib/format";
import { useSave } from "../lib/useSave";
import { Badge, Button, Checkbox, EmptyState, Field, Input, Select } from "./ui/index";

const T = t.cases;
const LINKS: Record<string, string> = { PROTOCOL: "/protocols", EQUIPMENT_VERIFICATION: "/verification/equipment", METHOD_VERIFICATION: "/verification/method" };
const decisions = Object.entries(T.decisions).map(([value, label]) => ({ value, label }));

/** Documents affected by a nonconformity; a decision is made for each, or for several at once. */
export function ImpactList({ caseId, items, editable, onChange }: { caseId: string; items: any[]; editable: boolean; onChange: (c: any) => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [form, setForm] = useState({ decision: "", comment: "", completedAt: "" });
  const { busy, save } = useSave();
  if (!items.length) return <EmptyState title={T.noImpacts} hint={T.noImpactsHint} />;
  const patch = (body: object) => save(async () => onChange(await api.patch(`/nonconformities/${caseId}/impacts`, body)));
  const apply = async () => {
    const body = { ids: picked, decision: form.decision, ...(form.comment.trim() ? { comment: form.comment } : {}), ...(form.completedAt ? { completedAt: form.completedAt } : {}) };
    if (await patch(body)) {
      setPicked([]);
      setForm({ decision: "", comment: "", completedAt: "" });
    }
  };
  const done = items.filter((i) => i.decision && (i.decision === "TASIR_YOQ" || i.completedAt)).length;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {editable && <Checkbox label={T.selectAll} checked={picked.length === items.length} onChange={(e) => setPicked(e.target.checked ? items.map((i) => i.id) : [])} />}
        <span className="ml-auto font-mono">{done} / {items.length} {T.decided}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded bg-sunken"><div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${(done / items.length) * 100}%` }} /></div>
      {editable && picked.length > 0 && (
        <div className="grid items-end gap-3 rounded-lg bg-primary-soft p-3 md:grid-cols-[200px_1fr_170px_auto]">
          <Field label={`${T.applyTo} (${picked.length})`}><Select value={form.decision} onChange={(e) => setForm({ ...form, decision: e.target.value })} placeholder={t.common.choose} options={decisions} /></Field>
          <Field label={T.comment}><Input value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} /></Field>
          <Field label={T.completedAt}><Input type="date" value={form.completedAt} onChange={(e) => setForm({ ...form, completedAt: e.target.value })} /></Field>
          <Button variant="primary" loading={busy} disabled={!form.decision} onClick={apply}>{t.common.save}</Button>
        </div>
      )}
      <ul className="divide-y divide-line rounded-lg border border-line">
        {items.map((i) => (
          <li key={i.id} className="grid items-center gap-3 p-3 md:grid-cols-[minmax(200px,1fr)_190px_minmax(140px,1fr)_160px]">
            <div className="flex items-center gap-2">
              {editable && <Checkbox label={<span className="sr-only">{i.targetNumber}</span>} checked={picked.includes(i.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, i.id] : picked.filter((x) => x !== i.id))} />}
              <div><Link to={`${LINKS[i.targetType] ?? "/protocols"}/${i.targetId}`} className="font-mono text-sm font-semibold text-primary hover:underline">{i.targetNumber}</Link><div className="text-xs text-muted">{T.types[i.targetType] ?? i.targetType}, {date(i.targetDate)}</div></div>
            </div>
            {editable ? (
              <>
                <Select aria-label={`${T.decision}: ${i.targetNumber}`} value={i.decision ?? ""} onChange={(e) => patch({ ids: [i.id], decision: e.target.value || null })} placeholder={`${T.decision}…`} options={decisions} />
                <Input key={`c${i.comment}`} aria-label={`${T.comment}: ${i.targetNumber}`} placeholder={T.comment} defaultValue={i.comment} onBlur={(e) => e.target.value !== i.comment && patch({ ids: [i.id], comment: e.target.value })} />
                {i.decision && i.decision !== "TASIR_YOQ" ? <Input key={`d${i.completedAt}`} type="date" aria-label={`${T.completedAt}: ${i.targetNumber}`} title={T.completedAt} defaultValue={isoDate(i.completedAt)} onBlur={(e) => e.target.value !== isoDate(i.completedAt) && patch({ ids: [i.id], completedAt: e.target.value || null })} /> : <span />}
              </>
            ) : (
              <><span>{i.decision ? <Badge tone={i.decision === "TASIR_YOQ" ? "ok" : "warn"}>{T.decisions[i.decision]}</Badge> : <Badge>{T.undecided}</Badge>}</span><span className="text-sm">{i.comment}</span><span className="font-mono text-sm">{date(i.completedAt)}</span></>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
