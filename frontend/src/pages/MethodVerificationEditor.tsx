import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { type MethodCriteriaInput, evaluateMethodVerification, parseNum, parseNumberRows } from "@shared/index";
import { MeasurementGrid } from "../components/MeasurementGrid";
import { VerificationBlock } from "../components/VerificationBlock";
import { StatusBadge, labelOf } from "../components/status";
import { Alert, Button, Card, Checkbox, Field, Input, Page, Select, SkeletonRows, Textarea } from "../components/ui/index";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { date, plain, today } from "../lib/format";
import { useMethods, useOptions } from "../lib/lookups";
import { useSave } from "../lib/useSave";
import { BlockRows, type BlockKey, Calibration, blockStatus, methodRows } from "./verification/results";

const T = t.verification;
type Blocks = Partial<Record<"repText" | "groupsText" | "trueText" | "muRef" | "uRef" | "calText" | "blankText" | "proficiencyTestId" | "referenceMaterialId", string>>;
/** Fields that belong to each optional block. */
const FIELDS = { b1: ["repText"], b2: ["groupsText"], b3: ["trueText", "muRef", "uRef", "referenceMaterialId"], b4: ["calText"], b5: ["blankText"], b7: ["proficiencyTestId"] } as const;
type Optional = keyof typeof FIELDS;
const CRITERIA: Record<Optional, Array<keyof MethodCriteriaInput>> = { b1: ["sigmaR", "maxRsdPct"], b2: ["maxRsdIpPct"], b3: ["recMin", "recMax"], b4: ["minR2"], b5: ["maxLoq"], b7: [] };

const SAMPLE: { blocks: Blocks; criteria: MethodCriteriaInput } = {
  blocks: { repText: "10,12; 10,08; 10,15; 10,11; 10,09; 10,14; 10,10; 10,13; 10,07; 10,12", groupsText: "10,12; 10,08; 10,15\n10,11; 10,09; 10,14\n10,10; 10,13; 10,07", muRef: "10,00", uRef: "0,05", calText: "1; 0,101\n2; 0,198\n3; 0,305\n4; 0,399\n5; 0,502\n6; 0,598" },
  criteria: { maxRsdPct: "5", recMin: "95", recMax: "105", minR2: "0,995" },
};
interface Cal { x: string; y: string }
const toCal = (text?: string): Cal[] => (text?.trim() ? text.trim().split("\n").map((l) => { const [x = "", y = ""] = l.includes(";") ? l.split(";").map((s) => s.trim()) : (parseNumberRows(l)[0] ?? []).map(plain); return { x, y }; }) : Array.from({ length: 5 }, () => ({ x: "", y: "" })));
const fromCal = (rows: Cal[]) => rows.filter((r) => r.x.trim() || r.y.trim()).map((r) => `${r.x}; ${r.y}`).join("\n");

export default function MethodVerificationEditor() {
  const { id } = useParams();
  const [query] = useSearchParams();
  const navigate = useNavigate();
  const methods = useMethods();
  const materials = useOptions<any>("/reference-materials", (m) => [m.name, m.certificateNo].filter(Boolean).join(" · "));
  const tests = useOptions<any>("/proficiency", (p) => `${p.number}, ${p.analyte || p.scheme} (${date(p.date)}): ${labelOf(p.conclusion)}`);
  const { busy, save } = useSave();
  const [error, setError] = useState("");
  const [ready, setReady] = useState(!id);
  const [head, setHead] = useState({ methodTemplateId: "", methodStandard: "", analyte: "", matrix: "", date: today(), conclusionNote: "" });
  const [blocks, setBlocks] = useState<Blocks>({});
  const [cal, setCal] = useState<Cal[]>(toCal());
  const [criteria, setCriteria] = useState<MethodCriteriaInput>({});
  const [on, setOn] = useState<Record<Optional, boolean>>({ b1: true, b2: false, b3: false, b4: false, b5: false, b7: false });
  const [lod, setLod] = useState<"linear" | "blank">("linear");

  const load = (b: Blocks, c: MethodCriteriaInput) => {
    setBlocks(b);
    setCriteria(c);
    setCal(toCal(b.calText));
    setLod(b.blankText ? "blank" : "linear");
    const has = (k: Optional) => FIELDS[k].some((f) => b[f]);
    setOn({ b1: has("b1"), b2: has("b2"), b3: has("b3"), b4: has("b4"), b5: has("b5") || has("b4"), b7: has("b7") });
  };
  useEffect(() => {
    if (!id) return;
    api.get(`/verifications/method/${id}`).then((r) => {
      setHead({ methodTemplateId: r.methodTemplateId ?? "", methodStandard: r.methodStandard, analyte: r.analyte, matrix: r.matrix, date: r.date, conclusionNote: r.conclusionNote });
      load(r.blocks, r.criteria);
      setReady(true);
    }, (e) => setError(e.message));
  }, [id]);

  /** Data of the blocks that are switched on. */
  const payload = useMemo(() => {
    const b: Blocks = {};
    const c: MethodCriteriaInput = { maxUPct: criteria.maxUPct, includeBiasSe: criteria.includeBiasSe };
    for (const k of Object.keys(FIELDS) as Optional[]) {
      if (!on[k] || (k === "b5" && lod === "linear")) continue;
      for (const f of FIELDS[k]) if (blocks[f]) b[f] = blocks[f];
    }
    if (on.b4) b.calText = fromCal(cal);
    for (const k of Object.keys(CRITERIA) as Optional[]) if (on[k]) for (const f of CRITERIA[k]) c[f] = criteria[f];
    return { blocks: b, criteria: Object.fromEntries(Object.entries(c).filter(([, v]) => v)) as MethodCriteriaInput };
  }, [blocks, cal, criteria, on, lod]);
  const pt = tests.rows.find((p) => p.id === payload.blocks.proficiencyTestId);
  const empty = !Object.values(payload.blocks).some((v) => v?.trim());
  const { result, problem } = useMemo(() => {
    if (empty) return { result: null, problem: "" };
    try {
      return { result: evaluateMethodVerification(payload.blocks, payload.criteria, pt ? { number: pt.number, z: pt.result?.z ?? null, en: pt.result?.en ?? null, conclusion: pt.conclusion } : null), problem: "" };
    } catch (err: any) {
      return { result: null, problem: err.message as string };
    }
  }, [payload, empty, pt]);
  // Opened from the method registry: the method is already chosen.
  useEffect(() => {
    const m = !id && methods.rows.find((x) => x.id === query.get("methodId"));
    if (m) setHead((h) => ({ ...h, methodTemplateId: m.id, methodStandard: h.methodStandard || m.methodStd || m.name }));
  }, [methods.rows.length]);
  const rows = result ? methodRows(result, payload.criteria) : null;

  if (!ready) return <Page title={T.meEdit}>{error ? <Alert>{error}</Alert> : <SkeletonRows rows={8} />}</Page>;
  const set = (patch: Partial<typeof head>) => setHead((h) => ({ ...h, ...patch }));
  const setBlock = (patch: Blocks) => setBlocks((b) => ({ ...b, ...patch }));
  const chooseMethod = (mid: string) => {
    const m = methods.rows.find((x) => x.id === mid);
    set({ methodTemplateId: mid, methodStandard: head.methodStandard || m?.methodStd || m?.name || "" });
  };
  const chooseMaterial = (rid: string) => {
    const m = materials.rows.find((x) => x.id === rid);
    const [u, k] = [parseNum(m?.expandedUncertainty), parseNum(m?.k) || 2];
    setBlock({ referenceMaterialId: rid, ...(m ? { muRef: plain(m.certifiedValue), uRef: Number.isFinite(u) ? plain(Number((u / k).toPrecision(8))) : "" } : {}) });
  };
  const submit = () => save(async () => {
    if (!head.methodStandard.trim()) throw new Error(`${T.methodStandard}: ${t.common.required}`);
    if (!result) throw new Error(problem || T.wait);
    const body = { ...head, methodTemplateId: head.methodTemplateId || null, ...payload };
    const saved = id ? await api.put(`/verifications/method/${id}`, body) : await api.post("/verifications/method", body);
    navigate(`/verification/method/${saved.id}`);
  });

  const area = (k: keyof Blocks, label: string, hint?: string, lines = 3) => <Field label={label} hint={hint}><Textarea rows={lines} className="font-mono" value={blocks[k] ?? ""} onChange={(e) => setBlock({ [k]: e.target.value })} /></Field>;
  const value = (k: keyof Blocks, label: string) => <Field label={label}><Input inputMode="decimal" className="font-mono" value={blocks[k] ?? ""} onChange={(e) => setBlock({ [k]: e.target.value })} /></Field>;
  const crit = (k: keyof MethodCriteriaInput, label: string, hint?: string) => <Field label={label} hint={hint}><Input inputMode="decimal" className="font-mono" value={criteria[k] ?? ""} onChange={(e) => setCriteria((c) => ({ ...c, [k]: e.target.value }))} /></Field>;
  const block = (key: Optional, children: React.ReactNode) => (
    <VerificationBlock key={key} code={key.toUpperCase()} title={T.blocks[key]} enabled={on[key]} onToggle={(v) => setOn((o) => ({ ...o, [key]: v }))} status={blockStatus(result, key)}>
      {children}
      {rows && <BlockRows rows={rows[key as BlockKey]} />}
    </VerificationBlock>
  );
  const pair = "grid gap-4 sm:grid-cols-2";
  const note = (text?: string | null) => text && <p className="text-sm text-warn">{text}</p>;

  return (
    <Page
      title={id ? T.meEdit : T.meNew} lead={T.listHint}
      actions={<>{!id && <Button onClick={() => load(SAMPLE.blocks, SAMPLE.criteria)}>{T.sample}</Button>}<Button onClick={() => navigate(-1)}>{t.common.cancel}</Button><Button variant="primary" loading={busy} onClick={submit}>{T.save}</Button></>}
    >
      <Card title={T.general}>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Field label={T.method}><Select value={head.methodTemplateId} onChange={(e) => chooseMethod(e.target.value)} placeholder={t.common.none} options={methods.options} /></Field>
          <Field label={T.methodStandard} required><Input value={head.methodStandard} onChange={(e) => set({ methodStandard: e.target.value })} /></Field>
          <Field label={t.common.date}><Input type="date" value={head.date} onChange={(e) => set({ date: e.target.value })} /></Field>
          <Field label={T.analyte}><Input value={head.analyte} onChange={(e) => set({ analyte: e.target.value })} /></Field>
          <Field label={T.matrix}><Input value={head.matrix} onChange={(e) => set({ matrix: e.target.value })} /></Field>
        </div>
      </Card>

      {block("b1", <>{area("repText", T.repText, T.repHint)}<div className={pair}>{crit("maxRsdPct", T.maxRsd)}{crit("sigmaR", T.sigmaR)}</div>{note(result?.b1?.warning)}</>)}
      {block("b2", <>{area("groupsText", T.groups, T.groupsHint, 4)}<div className={pair}>{crit("maxRsdIpPct", T.maxRsdIp, T.maxRsdIpHint)}</div></>)}
      {block("b3", <>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={T.crm}><Select value={blocks.referenceMaterialId ?? ""} onChange={(e) => chooseMaterial(e.target.value)} placeholder={T.crmManual} options={materials.options} /></Field>
          {value("muRef", T.muRef)}{value("uRef", T.uRef)}
        </div>
        {area("trueText", T.trueText, T.trueHint, 2)}
        <div className={pair}>{crit("recMin", T.recMin)}{crit("recMax", T.recMax, T.recHint)}</div>
      </>)}
      {block("b4", <>
        <div><div className="mb-1 text-sm font-medium">{T.cal}</div><p className="mb-2 text-xs text-muted">{T.calHint}</p><div className="max-w-md"><MeasurementGrid rows={cal} onChange={setCal} blank={() => ({ x: "", y: "" })} columns={[{ key: "x", label: "X" }, { key: "y", label: "Y" }]} /></div></div>
        <div className={pair}>{crit("minR2", T.minR2)}</div>
        {note(result?.b4?.warning)}
        {result?.b4 && <Calibration b4={result.b4} />}
      </>)}
      {block("b5", <>
        <div className={pair}><Field label={T.lodMethod}><Select value={lod} onChange={(e) => setLod(e.target.value as typeof lod)} options={[{ value: "linear", label: T.lodLinear }, { value: "blank", label: T.lodBlank }]} /></Field>{crit("maxLoq", T.maxLoq)}</div>
        {lod === "blank" ? area("blankText", T.blankText, T.blankHint, 2) : !result?.b4 && note(T.needsB4)}
        {note(result?.b5 && "warning" in result.b5 ? result.b5.warning : null)}
      </>)}
      <VerificationBlock code="B6" title={T.blocks.b6} status={blockStatus(result, "b6")}>
        <p className="text-sm text-muted">{T.b6Hint}</p>
        {result?.b6 ? <><div className={pair}>{crit("maxUPct", T.maxU)}<Checkbox className="sm:mt-6" label={T.biasSe} checked={criteria.includeBiasSe === "1"} onChange={(e) => setCriteria((c) => ({ ...c, includeBiasSe: e.target.checked ? "1" : "" }))} /></div><BlockRows rows={rows!.b6} /></> : result && <Alert tone="info">{T.missing}: {result.b6Missing.join(", ")}.</Alert>}
      </VerificationBlock>
      {block("b7", tests.options.length ? <Field label={T.pt}><Select value={blocks.proficiencyTestId ?? ""} onChange={(e) => setBlock({ proficiencyTestId: e.target.value })} placeholder={t.common.choose} options={tests.options} /></Field> : <p className="text-sm text-muted">{T.noPt} <Link to="/proficiency" className="text-primary underline">{t.nav.proficiency}</Link></p>)}

      <Card title={T.conclusion} actions={result && <StatusBadge code={result.conclusion} />}>
        {problem ? <Alert tone="warn">{problem}</Alert> : !result && <p className="text-muted">{T.wait}</p>}
        {result && result.noCriteria.length > 0 && <Alert tone="warn" title={`${T.noCriteria}: ${result.noCriteria.join(", ")}`}>{T.noCriteriaHint}</Alert>}
        <Field label={T.note} className="mt-4"><Textarea value={head.conclusionNote} onChange={(e) => set({ conclusionNote: e.target.value })} /></Field>
      </Card>
    </Page>
  );
}
