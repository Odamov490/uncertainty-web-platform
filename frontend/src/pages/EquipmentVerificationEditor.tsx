import { X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { type DecisionRuleType, type EquipmentPointInput, evaluateEquipmentVerification, parseNum } from "@shared/index";
import { MeasurementGrid } from "../components/MeasurementGrid";
import { StatusBadge, labelOf } from "../components/status";
import { Alert, Button, Card, Field, Input, Page, Select, SkeletonRows, Textarea } from "../components/ui/index";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { plain, today } from "../lib/format";
import { useEquipmentOptions, useOptions } from "../lib/lookups";
import { useSave } from "../lib/useSave";
import { EquipmentResult } from "./verification/results";

const T = t.verification;
const COMP = ["xLab", "xRef", "uLab", "uRef", "sigmaPt"] as const;

export default function EquipmentVerificationEditor() {
  const { id } = useParams();
  const [query] = useSearchParams();
  const navigate = useNavigate();
  const equipment = useEquipmentOptions();
  const materials = useOptions<any>("/reference-materials", (m) => [m.name, m.certificateNo].filter(Boolean).join(" · "));
  const { busy, save } = useSave();
  const [error, setError] = useState("");
  const [ready, setReady] = useState(!id);
  const [head, setHead] = useState({ equipmentId: query.get("equipmentId") ?? "", type: "MULTIPOINT" as "MULTIPOINT" | "COMPARISON", date: today(), rule: "GUARD_BAND" as DecisionRuleType, conclusionNote: "" });
  const [refs, setRefs] = useState<string[]>([]);
  const [points, setPoints] = useState<EquipmentPointInput[]>([]);
  const [comp, setComp] = useState({ xLab: "", xRef: "", uLab: "", uRef: "", sigmaPt: "" });
  const device = equipment.rows.find((e) => e.id === head.equipmentId);

  useEffect(() => {
    if (!id) return;
    api.get(`/verifications/equipment/${id}`).then((r) => {
      setHead({ equipmentId: r.equipmentId, type: r.type === "COMPARISON" ? "COMPARISON" : "MULTIPOINT", date: r.date, rule: r.criteria.rule ?? "GUARD_BAND", conclusionNote: r.conclusionNote });
      setPoints(r.data.points ?? []);
      if (r.data.comp) setComp(r.data.comp);
      setRefs(r.references.map((m: any) => m.id));
      setReady(true);
    }, (e) => setError(e.message));
  }, [id]);

  const material = (rid?: string) => materials.rows.find((m) => m.id === rid);
  /** A new point starts with what the registry already knows about the instrument and the standard. */
  const blank = (): EquipmentPointInput => {
    const m = material(refs[0]);
    return { nominal: "", readings: "", referenceU: plain(m?.expandedUncertainty), referenceK: plain(m?.k) || "2", resolution: plain(device?.resolution), mpe: device?.error && device.error !== "0" ? plain(device.error) : "", mpeMode: device?.mode === "pct" ? "pct" : "abs" };
  };
  // Until something is typed, the first empty rows follow the chosen instrument and standard.
  useEffect(() => {
    if (ready && points.every((p) => !p.nominal && !p.readings)) setPoints(Array.from({ length: Math.max(3, points.length) }, blank));
  }, [ready, device?.id, refs.join(), materials.rows.length]);
  const addRef = (rid: string) => {
    if (!rid || refs.includes(rid)) return;
    setRefs([...refs, rid]);
    const m = material(rid);
    if (m?.expandedUncertainty) setPoints((ps) => ps.map((p) => (p.referenceU ? p : { ...p, referenceU: plain(m.expandedUncertainty), referenceK: plain(m.k) || "2" })));
    if (head.type === "COMPARISON" && !comp.xRef && m?.certifiedValue) {
      const [u, k] = [parseNum(m.expandedUncertainty), parseNum(m.k) || 2];
      setComp((c) => ({ ...c, xRef: plain(m.certifiedValue), uRef: Number.isFinite(u) ? plain(Number(((u / k) * 2).toPrecision(8))) : c.uRef }));
    }
  };

  const data = useMemo(() => (head.type === "MULTIPOINT" ? { points: points.filter((p) => p.nominal.trim() || p.readings.trim()) } : { comp }), [head.type, points, comp]);
  const empty = "points" in data ? !data.points!.length : !comp.xLab.trim();
  const { evaluation, problem } = useMemo(() => {
    if (empty) return { evaluation: null, problem: "" };
    try {
      return { evaluation: evaluateEquipmentVerification(head.type, { rule: head.rule }, data), problem: "" };
    } catch (err: any) {
      return { evaluation: null, problem: err.message as string };
    }
  }, [head.type, head.rule, data, empty]);

  if (!ready) return <Page title={T.eqEdit}>{error ? <Alert>{error}</Alert> : <SkeletonRows rows={8} />}</Page>;
  const set = (patch: Partial<typeof head>) => setHead((h) => ({ ...h, ...patch }));
  const submit = () => save(async () => {
    if (!head.equipmentId) throw new Error(t.confirmations.equipment + ": " + t.common.required);
    if (!evaluation) throw new Error(problem || T.wait);
    const body = { equipmentId: head.equipmentId, type: head.type, date: head.date, criteria: { rule: head.rule }, data, referenceMaterialIds: refs, conclusionNote: head.conclusionNote };
    const saved = id ? await api.put(`/verifications/equipment/${id}`, body) : await api.post("/verifications/equipment", body);
    navigate(`/verification/equipment/${saved.id}`);
  });

  return (
    <Page title={id ? T.eqEdit : T.eqNew} lead={<>{T.chartHint} <Link className="text-primary underline" to="/verification/control-charts">{t.nav.controlCharts}</Link></>} actions={<><Button onClick={() => navigate(-1)}>{t.common.cancel}</Button><Button variant="primary" loading={busy} onClick={submit}>{T.save}</Button></>}>
      <Card title={T.general}>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Field label={T.equipment} required className="lg:col-span-2"><Select disabled={Boolean(id)} value={head.equipmentId} onChange={(e) => set({ equipmentId: e.target.value })} placeholder={t.common.choose} options={equipment.rows.filter((e) => e.status !== "RETIRED" || e.id === head.equipmentId).map((e) => ({ value: e.id, label: [e.code, e.name, e.serialNumber].filter(Boolean).join(" · ") + (e.status === "ACTIVE" ? "" : ` (${labelOf(e.status).toLowerCase()})`) }))} /></Field>
          <Field label={t.common.date}><Input type="date" value={head.date} onChange={(e) => set({ date: e.target.value })} /></Field>
          <Field label={T.type}><Select value={head.type} onChange={(e) => set({ type: e.target.value as typeof head.type })} options={Object.entries(T.types).map(([value, label]) => ({ value, label }))} /></Field>
          {head.type === "MULTIPOINT" && <Field label={T.rule} className="lg:col-span-2"><Select value={head.rule} onChange={(e) => set({ rule: e.target.value as DecisionRuleType })} options={Object.entries(T.rules).map(([value, label]) => ({ value, label }))} /></Field>}
          <Field label={T.addReference} className="lg:col-span-2"><Select value="" onChange={(e) => addRef(e.target.value)} placeholder={t.common.choose} options={materials.rows.filter((m) => !refs.includes(m.id) && m.status !== "DEPLETED").map((m) => ({ value: m.id, label: [m.name, m.certificateNo].filter(Boolean).join(" · ") }))} /></Field>
        </div>
        {refs.length ? (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label={T.references}>{refs.map((r) => { const m = material(r); return (
            <li key={r} className="inline-flex items-center gap-2 rounded-lg bg-sunken pl-3 text-sm"><span className="py-1.5">{m?.name}{m?.expandedUncertainty && <span className="font-mono text-muted"> U = {plain(m.expandedUncertainty)}, k = {plain(m.k)}</span>}</span>{m && m.dueState !== "ACTIVE" && <StatusBadge code={m.dueState} />}<button type="button" aria-label={`${t.common.delete}: ${m?.name}`} className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-line/50 md:h-8 md:w-8" onClick={() => setRefs(refs.filter((x) => x !== r))}><X className="h-3.5 w-3.5" /></button></li>
          ); })}</ul>
        ) : <p className="mt-3 text-sm text-muted">{T.noReferences}</p>}
      </Card>

      {head.type === "MULTIPOINT" ? (
        <Card title={T.points}>
          <p className="mb-3 text-sm text-muted">{T.pointsHint}</p>
          <MeasurementGrid rows={points} onChange={setPoints} blank={blank} columns={[
            { key: "nominal", label: T.nominal, width: 110 }, { key: "readings", label: T.readings, width: 260, text: true, placeholder: "99,96; 100,01; 99,98" }, { key: "referenceU", label: T.refU, width: 90 }, { key: "referenceK", label: T.refK, width: 60 },
            { key: "resolution", label: T.resolution, width: 110 }, { key: "mpe", label: T.mpe, width: 90 }, { key: "mpeMode", label: T.mpeMode, width: 100, options: [{ value: "abs", label: t.equipment.absolute }, { value: "pct", label: "%" }] },
          ]} />
        </Card>
      ) : (
        <Card title={T.comparison}><div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">{COMP.map((k) => <Field key={k} label={T.comp[k]}><Input inputMode="decimal" className="font-mono" value={comp[k]} onChange={(e) => setComp({ ...comp, [k]: e.target.value })} /></Field>)}</div></Card>
      )}

      <Card title={T.result} actions={evaluation && <StatusBadge code={evaluation.conclusion} />}>
        {problem ? <Alert tone="warn">{problem}</Alert> : evaluation ? <EquipmentResult type={head.type} result={evaluation.result} /> : <p className="py-4 text-center text-muted">{T.wait}</p>}
        <Field label={T.note} className="mt-4"><Textarea value={head.conclusionNote} onChange={(e) => set({ conclusionNote: e.target.value })} /></Field>
      </Card>
    </Page>
  );
}
