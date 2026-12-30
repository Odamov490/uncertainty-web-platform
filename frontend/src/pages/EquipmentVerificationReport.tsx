import { useParams } from "react-router-dom";
import { PSection, PTable, PrintDocument } from "../components/PrintDocument";
import { VerificationActions } from "../components/VerificationActions";
import { Warnings } from "../components/Warnings";
import { StatusBadge, labelOf } from "../components/status";
import { Alert, Card, Facts, Page, SkeletonRows } from "../components/ui/index";
import { t } from "../i18n/uz";
import { date, plain } from "../lib/format";
import { useApi } from "../lib/useApi";
import { EquipmentResult, equipmentTable, pointSummary } from "./verification/results";

const T = t.verification;
export default function EquipmentVerificationReport() {
  const { id } = useParams();
  const { data: r, error, reload } = useApi(`/verifications/equipment/${id}`);
  if (!r) return <Page title={T.eqTitle}>{error ? <Alert>{error}</Alert> : <SkeletonRows />}</Page>;
  const multi = r.type !== "COMPARISON";
  const facts: Array<[string, React.ReactNode]> = [
    [T.equipment, r.equipment.name], [t.equipment.code, r.equipment.code], [t.equipment.serial, r.equipment.serialNumber], [T.type, T.types[r.type] ?? r.type],
    ...(multi ? [[T.rule, T.rules[r.criteria.rule] ?? r.criteria.rule] as [string, string]] : []), [T.performer, r.performedBy?.fullName],
    [T.references, r.references.map((m: any) => [m.name, m.certificateNo && `№ ${m.certificateNo}`].filter(Boolean).join(", ")).join("; ")],
  ];
  const input = multi
    ? { head: [T.nominal, T.readings, T.refU, T.refK, T.resolution, T.mpe], rows: (r.data.points ?? []).map((p: any) => [plain(p.nominal), p.readings, plain(p.referenceU), plain(p.referenceK), plain(p.resolution), `${plain(p.mpe)}${p.mpeMode === "pct" ? " %" : ""}`]) }
    : { head: Object.values(T.comp), rows: [Object.keys(T.comp).map((k) => plain(r.data.comp?.[k]))] };
  const summary = pointSummary(r.result);
  return (
    <>
      <Page
        title={<span className="flex flex-wrap items-center gap-3"><span className="font-mono">{r.number}</span><StatusBadge code={r.status} /></span>} lead={`${r.equipment.name}, ${date(r.date)}`}
        actions={<VerificationActions kind="equipment" record={r} onChange={reload} danger={r.conclusion === "YAROQSIZ"} approveBody={r.conclusion === "YAROQSIZ" ? T.approveBad : undefined} />}
      >
        <Warnings items={r.warnings} />
        <Card><div className="flex flex-wrap items-center justify-between gap-3"><div><div className="text-sm text-muted">{T.conclusion}</div><div className={`text-2xl font-semibold ${r.conclusion === "YAROQLI" ? "text-ok" : r.conclusion === "YAROQSIZ" ? "text-bad" : "text-warn"}`}>{labelOf(r.conclusion)}</div></div></div>{r.conclusionNote && <p className="mt-2 text-sm">{r.conclusionNote}</p>}</Card>
        <Card title={T.result}><EquipmentResult type={r.type} result={r.result} /></Card>
        <Card title={T.general}><Facts items={facts} className="lg:grid-cols-3" /></Card>
      </Page>
      <PrintDocument kind="EQUIPMENT_VERIFICATION" title={T.printEq} number={r.number} date={r.date} token={r.verifyToken} draft={r.status !== "APPROVED"} facts={[...facts, [t.common.status, labelOf(r.status)]]} signatures={[{ role: r.performedBy?.category || T.performer, name: r.performedBy?.fullName ?? "" }, { role: t.form.approved, name: "" }]}>
        <PSection title={`1. ${T.input}`}><PTable {...input} /></PSection>
        <PSection title={`2. ${T.result}`}><PTable {...equipmentTable(r.type, r.result, labelOf)} /></PSection>
        <div className="mt-4 break-inside-avoid border-2 border-black px-3 py-2 text-[12pt] font-bold">{T.conclusion}: {labelOf(r.conclusion)}</div>
        {summary && <p className="mt-1">{summary}</p>}
        {r.conclusionNote && <p className="mt-1">{r.conclusionNote}</p>}
      </PrintDocument>
    </>
  );
}
