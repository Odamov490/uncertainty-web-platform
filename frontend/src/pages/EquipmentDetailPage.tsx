import { Ban, MoreHorizontal, Pencil, Printer, ShieldCheck, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmationsTable } from "./ConfirmationsPage";
import { EquipmentDialog, nearestDue } from "./EquipmentPage";
import { ControlChart } from "../components/ControlChart";
import { HistoryList } from "../components/HistoryList";
import { PSection, PTable, PrintDocument } from "../components/PrintDocument";
import { StatusBadge, StatusRing, labelOf } from "../components/status";
import { Alert, Button, Card, DataTable, EmptyState, Facts, Menu, Page, SkeletonRows, Tabs, ask } from "../components/ui/index";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { date } from "../lib/format";
import { useSettings } from "../lib/lookups";
import { useApi } from "../lib/useApi";

const T = t.equipment;

export default function EquipmentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const can = useCan();
  const { data: e, error, reload } = useApi(`/equipment/${id}`);
  const { data: settings } = useSettings();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState("records");
  if (!e) return <Page title={T.passport}>{error ? <Alert>{error}</Alert> : <SkeletonRows />}</Page>;

  const setStatus = async (status: string, title: string, body: string, danger = false) => {
    if ((await ask({ title: `${title}?`, body, confirm: title, danger })) === null) return;
    await api.put(`/equipment/${id}`, { status }).then(() => { toast.success(t.common.saved); reload(); }, (err) => toast.error(err.message));
  };
  const remove = async () => {
    if ((await ask({ title: t.common.deleteTitle, body: t.common.deleteBody, confirm: t.common.delete, danger: true })) === null) return;
    await api.del(`/equipment/${id}`).then(() => { toast.success(t.common.deleted); navigate("/equipment"); }, (err) => toast.error(err.message));
  };
  const off = e.status === "BLOCKED" || e.status === "RETIRED";
  const due = nearestDue(e);
  const error_ = e.error && e.error !== "0" ? `±${e.error}${e.mode === "pct" ? " %" : ` ${e.unit}`}` : "";
  const typeName = (code: string) => settings?.confirmationTypes.find((x) => x.code === code)?.name ?? code;
  const facts: Array<[string, React.ReactNode]> = [
    [T.code, e.code], [T.category, T.categories[e.category]], [T.manufacturer, e.manufacturer], [T.model, e.type], [T.serial, e.serialNumber],
    [T.range, [e.range, e.unit].filter(Boolean).join(" ")], [T.error, error_], [T.resolution, e.resolution], [T.location, e.location?.name], [T.responsible, e.responsible?.fullName],
    [T.commissioned, date(e.commissionedAt)], [T.stateControl, e.stateControl ? t.common.yes : t.common.no], [T.interval, e.verificationIntervalDays], [T.lastVerified, date(e.lastVerifiedAt)],
    [T.validUntil, date(e.validUntil)], [T.nextVerification, date(e.nextVerificationDue)], ...(e.notes ? [[t.common.notes, e.notes] as [string, string]] : []),
  ];

  return (
    <>
      <Page
        title={e.name}
        lead={<span className="flex flex-wrap items-center gap-2"><StatusBadge code={e.status} /><span className="font-mono">{[e.code, e.serialNumber].filter(Boolean).join(" · ")}</span></span>}
        actions={
          <>
            {can.write && e.status !== "RETIRED" && <Button asChild variant="primary"><Link to={`/verification/equipment/new?equipmentId=${e.id}`}><ShieldCheck className="h-4 w-4" />{T.verify}</Link></Button>}
            <Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>{t.common.print}</Button>
            {can.review && (
              <Menu
                trigger={<Button size="icon" aria-label={t.common.actions} className="md:h-10 md:w-10"><MoreHorizontal className="h-4 w-4" /></Button>}
                items={[
                  { label: t.common.edit, icon: <Pencil />, onSelect: () => setEditing(true) },
                  { label: T.block, icon: <Ban />, hidden: off, onSelect: () => setStatus("BLOCKED", T.block, T.blockBody, true) },
                  { label: e.status === "RETIRED" ? T.restore : T.unblock, icon: <Undo2 />, hidden: !off, onSelect: () => setStatus("ACTIVE", e.status === "RETIRED" ? T.restore : T.unblock, T.unblockBody) },
                  { label: T.retire, icon: <Ban />, hidden: e.status === "RETIRED", onSelect: () => setStatus("RETIRED", T.retire, T.retireBody, true) },
                  { label: t.common.delete, icon: <Trash2 />, danger: true, onSelect: remove },
                ]}
              />
            )}
          </>
        }
      >
        {e.status === "BLOCKED" && <Alert title={T.blockedAlert}>{T.blockedHint}</Alert>}
        <div className="grid items-start gap-4 lg:grid-cols-12">
          <Card title={T.main} className="lg:col-span-4">
            {due && !off && <div className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-sunken px-3 py-2"><div><div className="text-xs text-muted">{T.nearest}</div><div className="font-mono font-semibold">{date(due)}</div></div><StatusRing due={due} state={e.status} size={48} /></div>}
            <Facts items={facts} className="lg:grid-cols-1 xl:grid-cols-2" />
          </Card>
          <div className="min-w-0 lg:col-span-8">
            <Tabs value={tab} onChange={setTab} tabs={[
              { value: "records", label: T.records, count: e.metrologicalRecords.length, content: <><ConfirmationsTable equipmentId={e.id} rows={e.metrologicalRecords} reload={reload} adding={adding} setAdding={setAdding} />{can.review && e.metrologicalRecords.length > 0 && <Button className="mt-3" onClick={() => setAdding(true)}>{t.confirmations.add}</Button>}</> },
              { value: "verifications", label: T.verifications, count: e.verifications.length, content: <DataTable searchable={false} rows={e.verifications} href={(v: any) => `/verification/equipment/${v.id}`} empty={{ title: T.noVerifications }} columns={[{ header: t.common.code, value: (v) => v.number, mono: true }, { header: t.common.date, value: (v) => v.date, cell: (v) => date(v.date) }, { header: t.confirmations.conformity, value: (v) => labelOf(v.conclusion), cell: (v) => <StatusBadge code={v.conclusion} /> }, { header: t.common.status, value: (v) => labelOf(v.status), cell: (v) => <StatusBadge code={v.status} /> }]} /> },
              { value: "charts", label: T.charts, count: e.controlSeries.length, content: e.controlSeries.length ? <div className="space-y-4">{e.controlSeries.map((s: any) => <Card key={s.id} title={s.name} actions={<Button asChild size="sm" variant="ghost"><Link to={`/verification/control-charts?id=${s.id}`}>{t.common.open}</Link></Button>}><ControlChart height={260} series={{ ...s, rules: String(s.rules).split(",") }} /></Card>)}</div> : <EmptyState title={T.noCharts} /> },
              { value: "protocols", label: T.protocols, count: e.protocols.length, content: <DataTable searchable={false} rows={e.protocols} href={(p: any) => `/protocols/${p.id}`} empty={{ title: T.noProtocols }} columns={[{ header: t.common.code, value: (p) => p.code, mono: true }, { header: t.common.date, value: (p) => p.date, cell: (p) => date(p.date) }, { header: t.common.name, value: (p) => p.product }, { header: t.common.status, value: (p) => labelOf(p.status), cell: (p) => <StatusBadge code={p.status} /> }]} /> },
              { value: "cases", label: T.cases, count: e.nonconformities.length, content: <DataTable searchable={false} rows={e.nonconformities} href={(n: any) => `/nonconformities/${n.id}`} empty={{ title: T.noCases }} columns={[{ header: t.common.code, value: (n) => n.number, mono: true }, { header: t.common.date, value: (n) => n.openedAt, cell: (n) => date(n.openedAt) }, { header: t.common.details, value: (n) => n.description }, { header: t.common.status, value: (n) => labelOf(n.status), cell: (n) => <StatusBadge code={n.status} /> }]} /> },
              { value: "history", label: T.history, content: <Card><HistoryList items={e.history} /></Card> },
            ]} />
          </div>
        </div>
        {editing && <EquipmentDialog row={e} onClose={() => setEditing(false)} onSave={async (b) => { await api.put(`/equipment/${id}`, b); toast.success(t.common.saved); reload(); }} />}
      </Page>
      <PrintDocument kind="EQUIPMENT_PASSPORT" title={T.passport} number={e.code || e.serialNumber} facts={[[T.name, e.name], ...facts, [t.common.status, labelOf(e.status)]]} signatures={e.responsible ? [{ role: T.responsible, name: e.responsible.fullName }] : []}>
        {e.metrologicalRecords.length > 0 && <PSection title={T.records}><PTable head={[t.confirmations.type, t.confirmations.certificateNo, t.confirmations.performedBy, t.confirmations.performedAt, t.confirmations.validUntil, t.confirmations.conformity]} rows={e.metrologicalRecords.map((r: any) => [typeName(r.typeCode), r.certificateNo, r.performedBy, date(r.performedAt), date(r.validUntil), labelOf(r.conformity)])} /></PSection>}
        {e.verifications.length > 0 && <PSection title={T.verifications}><PTable head={[t.common.code, t.common.date, t.confirmations.conformity, t.common.status]} rows={e.verifications.map((v: any) => [v.number, date(v.date), labelOf(v.conclusion), labelOf(v.status)])} /></PSection>}
        {e.nonconformities.length > 0 && <PSection title={T.cases}><PTable head={[t.common.code, t.common.date, t.common.details, t.common.status]} rows={e.nonconformities.map((n: any) => [n.number, date(n.openedAt), n.description, labelOf(n.status)])} /></PSection>}
      </PrintDocument>
    </>
  );
}
