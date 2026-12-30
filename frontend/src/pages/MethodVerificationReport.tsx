import { Save } from "lucide-react";
import { useParams } from "react-router-dom";
import { PSection, PTable, PrintDocument } from "../components/PrintDocument";
import { SimpleTable } from "../components/SimpleTable";
import { VerificationActions } from "../components/VerificationActions";
import { Warnings } from "../components/Warnings";
import { StatusBadge, labelOf } from "../components/status";
import { Alert, Button, Card, Facts, Page, SkeletonRows } from "../components/ui/index";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { date, plain } from "../lib/format";
import { useOptions } from "../lib/lookups";
import { useApi } from "../lib/useApi";
import { useSave } from "../lib/useSave";
import { BLOCKS, BlockRows, Calibration, blockStatus, methodHead, methodRows, printRows, residualTable } from "./verification/results";

const T = t.verification;
export default function MethodVerificationReport() {
  const { id } = useParams();
  const can = useCan();
  const { data: v, error, reload } = useApi(`/verifications/method/${id}`);
  const materials = useOptions<any>(v?.blocks.referenceMaterialId ? "/reference-materials" : null, (m) => m.name);
  const { busy, save } = useSave();
  if (!v) return <Page title={T.meTitle}>{error ? <Alert>{error}</Alert> : <SkeletonRows />}</Page>;
  const r = v.result;
  const rows = methodRows(r, v.criteria);
  const used = BLOCKS.filter((b) => r[b]);
  const crm = materials.rows.find((m) => m.id === v.blocks.referenceMaterialId);
  const facts: Array<[string, React.ReactNode]> = [
    [T.method, v.methodTemplate?.name], [T.methodStandard, v.methodStandard], [T.analyte, v.analyte], [T.matrix, v.matrix], [T.performer, v.performedBy?.fullName],
    ...(crm ? [[T.crm, [crm.name, crm.certificateNo && `№ ${crm.certificateNo}`].filter(Boolean).join(", ")] as [string, string]] : []), ...(r.b7 ? [[T.pt, r.b7.number] as [string, string]] : []),
  ];
  const input = ([["repText", T.repText], ["groupsText", T.groups], ["muRef", T.muRef], ["uRef", T.uRef], ["trueText", T.trueText], ["calText", `${T.cal} (X; Y)`], ["blankText", T.blankText]] as const).filter(([k]) => v.blocks[k]).map(([k, label]) => [label, <span key={k} className="whitespace-pre-line">{plain(v.blocks[k])}</span>]);
  const saveBudget = () => save(() => api.post("/uncertainty-budgets", {
    methodTemplateId: v.methodTemplateId, name: `${v.analyte || v.methodTemplate.name}, % (${v.number})`,
    sources: [{ name: "u_Rw, %", value: plain(r.b6.uRwPct) }, { name: "u_bias, %", value: plain(r.b6.uBiasPct) }].map((s) => ({ ...s, distribution: "standard", divisor: "1", sensitivity: "1" })),
  }), T.budgetSaved);
  return (
    <>
      <Page
        title={<span className="flex flex-wrap items-center gap-3"><span className="font-mono">{v.number}</span><StatusBadge code={v.status} /></span>} lead={`${v.methodTemplate?.name || v.methodStandard}, ${date(v.date)}`}
        actions={<VerificationActions kind="method" record={v} onChange={reload} approveBody={v.conclusion === "MUVOFIQ_EMAS" ? T.approveBadMethod : undefined} />}
      >
        <Warnings items={v.warnings} />
        <Card>
          <div className="text-sm text-muted">{T.conclusion}</div>
          <div className={`text-2xl font-semibold ${v.conclusion === "MUVOFIQ" ? "text-ok" : v.conclusion === "MUVOFIQ_EMAS" ? "text-bad" : "text-warn"}`}>{labelOf(v.conclusion)}</div>
          {r.noCriteria.length > 0 && <p className="mt-2 text-sm">{T.noCriteria}: {r.noCriteria.join(", ")}. {T.noCriteriaHint}</p>}
          {v.conclusionNote && <p className="mt-2 text-sm">{v.conclusionNote}</p>}
        </Card>
        {used.map((b) => {
          const status = blockStatus(r, b);
          return (
            <Card key={b} title={`${b.toUpperCase()}. ${T.blocks[b]}`} actions={status && <StatusBadge code={status} />}>
              <BlockRows rows={rows[b]} />
              {b === "b4" && <div className="mt-4 space-y-4"><Calibration b4={r.b4} /><div className="max-w-xl"><SimpleTable {...residualTable(r.b4)} text={[]} /></div></div>}
              {b === "b6" && can.write && <Button className="mt-4" icon={<Save className="h-4 w-4" />} loading={busy} disabled={!v.methodTemplateId} title={v.methodTemplateId ? undefined : T.budgetNeedsMethod} onClick={saveBudget}>{T.saveBudget}</Button>}
            </Card>
          );
        })}
        <Card title={T.general}><Facts items={facts} className="lg:grid-cols-3" /></Card>
      </Page>
      <PrintDocument kind="METHOD_VERIFICATION" title={T.printMe} number={v.number} date={v.date} token={v.verifyToken} draft={v.status !== "APPROVED"} facts={[...facts, [t.common.status, labelOf(v.status)]]} signatures={[{ role: v.performedBy?.category || T.performer, name: v.performedBy?.fullName ?? "" }, { role: t.form.approved, name: "" }]}>
        <PSection title={`1. ${T.input}`}><PTable rows={input} /></PSection>
        <PSection title={`2. ${T.summary}`}><PTable head={["", ...methodHead]} rows={used.flatMap((b) => printRows(rows[b]).map((x, i) => [i ? " " : b.toUpperCase(), ...x]))} /></PSection>
        {r.b4 && <div className="mt-3"><Calibration b4={r.b4} /></div>}
        <div className="mt-4 break-inside-avoid border-2 border-black px-3 py-2 text-[12pt] font-bold">{T.conclusion}: {labelOf(v.conclusion)}</div>
        {r.noCriteria.length > 0 && <p className="mt-1">{T.noCriteria}: {r.noCriteria.join(", ")}</p>}
        {v.conclusionNote && <p className="mt-1">{v.conclusionNote}</p>}
      </PrintDocument>
    </>
  );
}
