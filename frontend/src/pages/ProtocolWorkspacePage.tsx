import { Archive, Ban, Check, Copy, FileDown, FileSpreadsheet, Minus, MoreHorizontal, Plus, Printer, RotateCcw, Save, Send, Undo2, X } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { EXECUTOR_CATEGORIES, FORMULA_PRESETS, type GumCalculationResult, calculateGum, sortExecutors } from "@shared/index";
import { CalcRule } from "../components/CalcRule";
import { FormulaEditor } from "../components/FormulaEditor";
import { HistoryList } from "../components/HistoryList";
import { MeasurementGrid, gridInput } from "../components/MeasurementGrid";
import { DecisionBanner, ResultCard } from "../components/ResultCard";
import { GumShares, MonteCarlo } from "../components/UncertaintyAnalysis";
import { Warnings } from "../components/Warnings";
import { StatusBadge, labelOf } from "../components/status";
import { Alert, Button, Card, Checkbox, Field, Input, Menu, Page, Select, SkeletonRows, Tooltip, ask } from "../components/ui/index";
import { useAuth, useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { API_URL, ApiError, api } from "../lib/api";
import { cn } from "../lib/cn";
import { date, dateTime, num, plain } from "../lib/format";
import { useEquipmentOptions, useMethods, useOptions } from "../lib/lookups";
import { ProtocolPrint, exportProtocol } from "./protocol/ProtocolPrint";
import { type Doc, blankMeta, blankRow, correlationText, metricRows, toDoc, toInput, toPayload } from "./protocol/model";

const T = t.calc;
const Head = ({ n, children }: { n: string; children: React.ReactNode }) => <span className="flex items-center gap-2"><span className="font-mono text-xs font-medium text-muted">{n}</span>{children}</span>;

export default function ProtocolWorkspacePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const can = useCan();
  const [p, setP] = useState<any>(null);
  const [doc, setDoc] = useState<Doc | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<"" | "saving" | "saved" | "error">("");
  const [varsText, setVarsText] = useState("");
  const [exec, setExec] = useState({ cat: "", name: "" });
  const registry = useEquipmentOptions();
  const methods = useMethods();
  const documents = useOptions<{ id: string; code: string }>("/normative-documents", (d) => d.code);
  const stored = useRef("");
  const pending = useRef<{ id: string; body: any } | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const accept = useCallback((x: any) => {
    const d = toDoc(x);
    stored.current = JSON.stringify(toPayload(d));
    pending.current = null;
    setP(x);
    setDoc(d);
    setVarsText(d.variables.join(", "));
    setSaving("");
  }, []);
  useEffect(() => {
    let live = true;
    setP(null);
    setError("");
    api.get(`/protocols/${id}`).then((x) => live && accept(x), (e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [id, accept]);

  const editable = Boolean(p && p.status === "DRAFT" && can.write && (can.review || p.createdBy?.id === user?.id));
  const input = useMemo(() => (doc ? toInput(doc) : null), [doc]);
  const empty = !doc || doc.rows.every((r) => doc.variables.every((v) => !String(r[v] ?? "").trim()));
  const { result, problem } = useMemo<{ result: GumCalculationResult | null; problem: string }>(() => {
    if (!p || !input) return { result: null, problem: "" };
    // A locked document shows the stored result, not a recalculated one.
    if (p.status !== "DRAFT") return { result: p.lastResult && { ...p.lastResult, veff: p.lastResult.veff ?? Infinity }, problem: "" };
    if (empty) return { result: null, problem: "" };
    try {
      return { result: calculateGum(input), problem: "" };
    } catch (err: any) {
      return { result: null, problem: err.message };
    }
  }, [p, input, empty]);

  // ---------------------------------------------------------------- saving
  const save = useCallback(async (quiet = false): Promise<boolean> => {
    if (!doc || !editable) return true;
    const body = toPayload(doc);
    const json = JSON.stringify(body);
    if (json === stored.current) {
      if (!quiet) toast.success(t.common.saved);
      return true;
    }
    if (!doc.formula.trim() || !doc.resultSymbol.trim()) {
      if (!quiet) toast.error(T.needFormula);
      return false;
    }
    setSaving("saving");
    try {
      const x = await api.put(`/protocols/${id}`, body);
      stored.current = json;
      if (pending.current && JSON.stringify(pending.current.body) === json) pending.current = null;
      setP((old: any) => (old?.id === x.id ? { ...x, revisions: old.revisions } : old));
      setSaving("saved");
      if (!quiet) toast.success(t.common.saved);
      return true;
    } catch (err: any) {
      setSaving("error");
      toast.error(err.message, { id: "save" });
      return false;
    }
  }, [doc, editable, id]);

  useEffect(() => {
    if (!doc || !editable) return;
    const body = toPayload(doc);
    if (JSON.stringify(body) === stored.current) {
      pending.current = null;
      return;
    }
    pending.current = { id: id!, body };
    const timer = window.setTimeout(() => save(true), 1500);
    return () => window.clearTimeout(timer);
  }, [doc, editable, save]);
  // Leaving before the timer fires must not lose the last edit.
  useEffect(() => () => {
    const last = pending.current;
    pending.current = null;
    if (last?.body.formula.trim() && last.body.resultSymbol.trim()) api.put(`/protocols/${last.id}`, last.body).catch(() => undefined);
  }, [id]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => pending.current && e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      save();
      resultRef.current?.scrollIntoView({ block: "start" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  if (!p || !doc) return <Page title={t.nav.calc}>{error ? <Alert>{error}</Alert> : <SkeletonRows rows={8} />}</Page>;
  const set = (patch: Partial<Doc>) => setDoc((d) => (d ? { ...d, ...patch } : d));

  // ---------------------------------------------------------------- actions
  const setStatus = async (status: string, reason = ""): Promise<void> => {
    if (!(await save(true))) return;
    try {
      accept(await api.post(`/protocols/${id}/status`, { status, reason }));
      toast.success(labelOf(status));
    } catch (err: any) {
      if (err instanceof ApiError && err.code === "BLOCKED_EQUIPMENT") {
        const why = await ask({ title: T.overrideTitle, body: err.message, reason: T.overrideReason, confirm: T.approveAnyway, danger: true });
        if (why !== null) return setStatus(status, why);
      } else toast.error(err.message);
    }
  };
  const confirmStatus = async (status: string, a: Parameters<typeof ask>[0]) => {
    const reason = await ask(a);
    if (reason !== null) await setStatus(status, reason);
  };
  const duplicate = async () => {
    if (!(await save(true))) return;
    await api.post(`/protocols/${id}/duplicate`).then((x) => navigate(`/protocols/${x.id}`), (e) => toast.error(e.message));
  };
  const pdf = async () => {
    if (await save(true)) window.location.assign(`${API_URL}/protocols/${id}/pdf`);
  };
  const applyVariables = () => {
    const names = [...new Set(varsText.split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean))];
    if (!names.length) return setVarsText(doc.variables.join(", "));
    setVarsText(names.join(", "));
    if (names.join() !== doc.variables.join()) set({ variables: names, meta: { ...Object.fromEntries(names.map((v) => [v, blankMeta])), ...doc.meta }, correlations: doc.correlations.filter((c) => names.includes(c.v1) && names.includes(c.v2)) });
  };
  const loadPreset = async (key: string) => {
    const s = FORMULA_PRESETS.find((x) => x.key === key);
    if (!s || (!empty && (await ask({ title: s.name, body: T.presetReplace, confirm: T.replace })) === null)) return;
    set({
      resultSymbol: s.resultSymbol, resultUnit: s.resultUnit, formula: s.formula, variables: s.variables, equipment: s.equipment.map((e) => ({ ...e })), meta: { ...s.meta }, rows: s.rows.map((r) => ({ ...r })), correlations: s.correlations.map((c) => ({ ...c })),
      normMin: s.normMin, normMax: s.normMax, ...(s.normStd ? { normStd: s.normStd } : {}), ...(s.methodStd ? { methodStd: s.methodStd } : {}),
    });
    setVarsText(s.variables.join(", "));
  };
  const applyEquipment = (list = doc.equipment, onlyEmpty = false) => {
    const meta = { ...doc.meta };
    let n = 0;
    for (const e of list) {
      const m = meta[e.param.trim()];
      if (!m || !doc.variables.includes(e.param.trim()) || (onlyEmpty && String(m.U).trim() !== "" && Number(m.U) !== 0)) continue;
      meta[e.param.trim()] = { ...m, unit: e.unit.trim() || m.unit, U: e.error.trim() || m.U, mode: e.mode };
      n++;
    }
    return { meta, n };
  };
  const addFromRegistry = (eqId: string) => {
    const e = registry.rows.find((x) => x.id === eqId);
    if (!e) return;
    const equipment = [...doc.equipment, { id: e.id, param: e.param || doc.variables.find((v) => !doc.equipment.some((x) => x.param === v)) || "", name: e.name, range: e.range, unit: e.unit, error: e.error, mode: e.mode, serialNumber: e.serialNumber }];
    set({ equipment, meta: applyEquipment(equipment, true).meta });
  };
  const setMeta = (v: string, patch: object) => set({ meta: { ...doc.meta, [v]: { ...(doc.meta[v] ?? blankMeta), ...patch } } });
  const step = (by: number) => result && set({ precisionMode: String(Math.min(8, Math.max(0, result.decimals + by))) });
  const text = (key: "product" | "resultSymbol" | "resultUnit" | "normMin" | "normMax", label: string, props: React.ComponentProps<typeof Input> = {}) => <Field label={label}><Input disabled={!editable} value={doc[key]} onChange={(e) => set({ [key]: e.target.value })} {...props} /></Field>;
  /** Free text; when it matches a registered document, the link is stored too, so a cancelled one can be reported. */
  const docField = (key: "normStd" | "methodStd", idKey: "normDocumentId" | "methodDocumentId", label: string) => (
    <Field label={label}><Input disabled={!editable} list="normative-documents" value={doc[key]} onChange={(e) => set({ [key]: e.target.value, [idKey]: documents.rows.find((d) => d.code === e.target.value.trim())?.id ?? "" })} /></Field>
  );
  const legacy = doc.calcMode === "legacy";
  const linked = doc.equipment.flatMap((e) => registry.rows.filter((r) => r.id === e.id && r.status !== "ACTIVE"));
  const owner = p.createdBy?.id === user?.id;
  const tip = (key: string, label: string) => <Tooltip content={<span className="formula">{T.tips[key]}</span>}>{label}</Tooltip>;

  return (
    <>
      <Page
        wide
        title={<span className="flex flex-wrap items-center gap-3"><span className="font-mono">{p.code}</span><StatusBadge code={p.status} /></span>}
        lead={<span className="flex flex-wrap gap-x-3"><span>{doc.product || date(doc.date)}</span>{p.version > 1 && <span>{p.version}-{T.version}</span>}{editable && saving && <span aria-live="polite" className={cn(saving === "error" && "text-bad")}>{{ saving: T.saving, saved: T.saved, error: T.notSaved }[saving]}</span>}</span>}
        actions={
          <>
            {p.status === "DRAFT" && editable && <><Button icon={<Save className="h-4 w-4" />} title={T.shortcut} onClick={() => save()}>{T.save}</Button><Button variant="primary" icon={<Send className="h-4 w-4" />} disabled={!result} onClick={() => setStatus("REVIEW")}>{t.actions.submit}</Button></>}
            {p.status === "REVIEW" && (can.review || owner) && <Button icon={<Undo2 className="h-4 w-4" />} onClick={() => setStatus("DRAFT")}>{t.actions.reject}</Button>}
            {p.status === "REVIEW" && can.review && <Button variant="primary" icon={<Check className="h-4 w-4" />} onClick={() => confirmStatus("APPROVED", { title: T.approveTitle, body: T.approveBody, confirm: t.actions.approve })}>{t.actions.approve}</Button>}
            {p.status !== "DRAFT" && <Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>{t.common.print}</Button>}
            <Menu trigger={<Button size="icon" className="md:h-10 md:w-10" aria-label={t.common.actions}><MoreHorizontal className="h-4 w-4" /></Button>} items={[
              { label: t.common.print, icon: <Printer />, hidden: p.status !== "DRAFT", onSelect: () => window.setTimeout(() => window.print(), 50) },
              { label: t.actions.pdf, icon: <FileDown />, onSelect: pdf },
              { label: t.actions.excel, icon: <FileSpreadsheet />, onSelect: () => exportProtocol(p, doc, result) },
              { label: t.actions.duplicate, icon: <Copy />, hidden: !can.write, onSelect: duplicate },
              { label: t.actions.newVersion, icon: <RotateCcw />, hidden: !can.review || p.status !== "APPROVED", onSelect: () => confirmStatus("DRAFT", { title: T.newVersionTitle, body: T.newVersionBody, reason: T.reason, confirm: t.actions.newVersion }) },
              { label: t.actions.archive, icon: <Archive />, hidden: !can.admin || p.status === "ARCHIVED" || p.status === "CANCELLED", onSelect: () => confirmStatus("ARCHIVED", { title: T.archiveTitle, body: T.archiveBody, confirm: t.actions.archive }) },
              { label: t.actions.cancelDoc, icon: <Ban />, danger: true, hidden: !can.review || p.status === "CANCELLED" || p.status === "ARCHIVED", onSelect: () => confirmStatus("CANCELLED", { title: T.cancelTitle, body: T.cancelBody, reason: T.reason, confirm: t.actions.cancelDoc, danger: true }) },
            ]} />
          </>
        }
      >
        <Warnings items={p.warnings} />
        {p.overrideReason && <Alert tone="info" title={T.override}>{p.overrideReason}</Alert>}
        <datalist id="normative-documents">{documents.rows.map((d) => <option key={d.id} value={d.code} />)}</datalist>

        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(400px,480px)]">
          <div className="min-w-0 space-y-4">
            <Card title={<Head n="00">{T.s00}</Head>}>
              <div className="grid gap-4 md:grid-cols-2">
                {text("product", T.product)}
                <Field label={t.common.date}><Input type="date" disabled={!editable} value={doc.date} onChange={(e) => set({ date: e.target.value })} /></Field>
                {docField("normStd", "normDocumentId", T.norm)}
                {docField("methodStd", "methodDocumentId", T.method)}
                <Field label={T.template}><Select disabled={!editable} value={doc.templateId} onChange={(e) => set({ templateId: e.target.value })} placeholder={T.noTemplate} options={methods.options} /></Field>
              </div>
              <div className="mt-4">
                <div className="mb-1 text-sm font-medium">{T.executors}</div>
                <ul className="flex flex-wrap gap-2">
                  {sortExecutors(doc.executors).map((e, i) => (
                    <li key={i} className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-sunken pl-3 pr-1 text-sm"><span className="py-1 pr-2"><span className="font-medium">{e.name}</span>, {e.cat}</span>
                      {editable && <button type="button" aria-label={`${t.common.delete}: ${e.name}`} className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-line/50 md:h-7 md:w-7" onClick={() => set({ executors: doc.executors.filter((x) => x !== e) })}><X className="h-3.5 w-3.5" /></button>}
                    </li>
                  ))}
                  {!doc.executors.length && <li className="text-sm text-muted">{T.noExecutors}</li>}
                </ul>
                {editable && (
                  <form className="mt-3 grid gap-2 md:grid-cols-[220px_1fr_auto]" onSubmit={(e) => { e.preventDefault(); if (exec.name.trim()) { set({ executors: [...doc.executors, { cat: exec.cat || EXECUTOR_CATEGORIES[2], name: exec.name.trim() }] }); setExec({ ...exec, name: "" }); } }}>
                    <Select aria-label={T.category} value={exec.cat || EXECUTOR_CATEGORIES[2]} onChange={(e) => setExec({ ...exec, cat: e.target.value })} options={EXECUTOR_CATEGORIES.map((c) => ({ value: c, label: c }))} />
                    <Input aria-label={T.executorName} placeholder={T.executorName} value={exec.name} onChange={(e) => setExec({ ...exec, name: e.target.value })} />
                    <Button type="submit" icon={<Plus className="h-4 w-4" />}>{t.common.add}</Button>
                  </form>
                )}
              </div>
            </Card>

            <Card title={<Head n="01">{T.s01}</Head>} actions={editable && <Select aria-label={T.preset} className="w-auto max-w-[220px]" value="" onChange={(e) => loadPreset(e.target.value)} placeholder={T.preset} options={FORMULA_PRESETS.map((x) => ({ value: x.key, label: x.name }))} />}>
              <div className="mb-4 grid gap-4 md:grid-cols-[1fr_1fr_2fr]">
                {text("resultSymbol", T.symbol, { className: "formula" })}
                {text("resultUnit", T.unit)}
                <Field label={T.variables} hint={editable ? T.variablesHint : undefined}><Input className="formula" disabled={!editable} value={varsText} onChange={(e) => setVarsText(e.target.value)} onBlur={applyVariables} onKeyDown={(e) => e.key === "Enter" && applyVariables()} /></Field>
              </div>
              <FormulaEditor symbol={doc.resultSymbol} formula={doc.formula} variables={doc.variables} disabled={!editable} onChange={(formula) => set({ formula })} />
            </Card>

            <Card title={<Head n="01B">{T.s01b}</Head>}>
              {editable && (
                <div className="mb-3 flex flex-wrap gap-2">
                  <Select aria-label={T.fromRegistry} className="w-full md:w-auto md:max-w-xs" value="" onChange={(e) => addFromRegistry(e.target.value)} placeholder={T.fromRegistry} options={registry.rows.filter((r) => r.status !== "RETIRED").map((r) => ({ value: r.id, label: `${r.param ? `${r.param}: ` : ""}${r.name}${r.status !== "ACTIVE" ? ` (${labelOf(r.status).toLowerCase()})` : ""}` }))} />
                  <Button icon={<Plus className="h-4 w-4" />} onClick={() => set({ equipment: [...doc.equipment, { param: "", name: "", range: "", unit: "", error: "", mode: "abs" }] })}>{T.manual}</Button>
                  {doc.equipment.length > 0 && <Button onClick={() => { const { meta, n } = applyEquipment(); set({ meta }); n ? toast.success(`${n} ${T.applied}`) : toast.error(T.noMatch); }}>{T.applyTo02}</Button>}
                </div>
              )}
              {linked.length > 0 && <div className="mb-3 flex flex-wrap gap-2">{linked.map((e) => <span key={e.id} className="inline-flex items-center gap-2 text-sm">{e.name}<StatusBadge code={e.status} /></span>)}</div>}
              {doc.equipment.length ? (
                <MeasurementGrid
                  numbered={false} min={0} disabled={!editable} rows={doc.equipment} onChange={(equipment) => set({ equipment })} blank={() => ({ param: "", name: "", range: "", unit: "", error: "", mode: "abs" as const })}
                  columns={[{ key: "param", label: T.param, width: 72, text: true }, { key: "name", label: T.equipmentName, width: 180, text: true }, { key: "range", label: T.range, width: 88, text: true }, { key: "unit", label: T.unit, width: 72, text: true }, { key: "error", label: T.error, width: 80 }, { key: "mode", label: T.mode, width: 90, options: [{ value: "abs", label: t.equipment.absolute }, { value: "pct", label: "%" }] }]}
                />
              ) : <p className="text-sm text-muted">{T.noEquipment}</p>}
            </Card>

            <Card title={<Head n="02">{T.s02}</Head>}>
              {editable && <p className="mb-3 text-sm text-muted">{T.gridHint}</p>}
              <MeasurementGrid
                disabled={!editable} rows={doc.rows} onChange={(rows) => set({ rows })} blank={() => blankRow(doc.variables)}
                columns={doc.variables.map((v) => ({ key: v, name: v, label: <span className="formula">{v}</span>, width: 104 }))}
                head={[
                  { label: T.unit, cell: (v) => <input aria-label={`${T.unit}: ${v}`} className={gridInput} disabled={!editable} value={doc.meta[v]?.unit ?? ""} onChange={(e) => setMeta(v, { unit: e.target.value })} /> },
                  { label: T.devU, cell: (v) => <input aria-label={`${T.devU}: ${v}`} inputMode="decimal" className={gridInput} disabled={!editable} value={doc.meta[v]?.U ?? ""} onChange={(e) => setMeta(v, { U: e.target.value })} /> },
                  { label: T.devMode, cell: (v) => <select aria-label={`${T.devMode}: ${v}`} className={gridInput} disabled={!editable} value={doc.meta[v]?.mode ?? "abs"} onChange={(e) => setMeta(v, { mode: e.target.value })}><option value="abs">{t.equipment.absolute}</option><option value="pct">%</option></select> },
                  { label: T.devK, cell: (v) => <input aria-label={`${T.devK}: ${v}`} inputMode="decimal" className={gridInput} disabled={!editable} value={doc.meta[v]?.k ?? ""} onChange={(e) => setMeta(v, { k: e.target.value })} /> },
                ]}
              />
              {p.environment?.length > 0 && <div className="mt-3 text-sm"><span className="font-medium">{T.environment}: </span>{p.environment.map((e: any) => `${e.location}, ${[e.temperature !== null && `${plain(e.temperature)} °C`, e.humidity !== null && `${plain(e.humidity)} %`].filter(Boolean).join(", ")} (${dateTime(e.measuredAt)})`).join("; ")}</div>}
            </Card>

            <Card title={<Head n="03">{T.s03}</Head>} actions={editable && <Button size="sm" icon={<Plus className="h-4 w-4" />} disabled={doc.variables.length < 2} title={doc.variables.length < 2 ? T.needTwo : undefined} onClick={() => set({ correlations: [...doc.correlations, { v1: doc.variables[0], v2: doc.variables[1], r: null, auto: false }] })}>{T.addPair}</Button>}>
              {doc.correlations.length ? (
                <ul className="space-y-3">
                  {doc.correlations.map((c, i) => {
                    const auto = legacy || c.auto === true;
                    const edit = (patch: object) => set({ correlations: doc.correlations.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
                    const found = result?.correlationDetails.find((d) => d.v1 === c.v1 && d.v2 === c.v2);
                    const pick = (key: "v1" | "v2") => <Select aria-label={`${T.param} ${key === "v1" ? 1 : 2}`} className="formula w-auto min-w-[80px]" disabled={!editable} value={c[key]} onChange={(e) => edit({ [key]: e.target.value })} options={doc.variables.map((v) => ({ value: v, label: v }))} />;
                    return (
                      <li key={i} className="flex flex-wrap items-center gap-2">
                        {pick("v1")}<span className="text-muted">↔</span>{pick("v2")}
                        <span className="font-mono">r =</span>
                        <NumberInput label={T.rLabel} disabled={!editable || auto} value={auto ? (found ? Number(found.r.toFixed(3)) : null) : c.r ?? null} onChange={(r) => edit({ r: r === null ? null : Math.max(-1, Math.min(1, r)) })} />
                        <Checkbox label={<span title={T.autoHint}>{T.auto}</span>} disabled={!editable || legacy} checked={auto} onChange={(e) => edit({ auto: e.target.checked })} />
                        {editable && <Button variant="ghost" size="icon" aria-label={t.common.delete} onClick={() => set({ correlations: doc.correlations.filter((_, j) => j !== i) })}><X className="h-4 w-4" /></Button>}
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="text-sm text-muted">{T.noPairs}</p>}
            </Card>
          </div>

          <div ref={resultRef} className="min-w-0 scroll-mt-16 space-y-4 xl:sticky xl:top-[72px] xl:max-h-[calc(100dvh-88px)] xl:overflow-y-auto xl:pb-2">
            <Card title={<Head n="04">{T.s04}</Head>} actions={result && (result.decision.normMin !== null || result.decision.normMax !== null) && <StatusBadge code={result.decision.status} />}>
              {problem ? <Alert>{problem}</Alert> : !result ? <p className="py-6 text-center text-muted">{T.waiting}</p> : (
                <div className="space-y-4">
                  <ResultCard result={result} />
                  <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line">
                    {([["uc", T.uc, `${num(result.uC, result.detailDecimals + 1)} ${result.resultUnit}`], ["veff", T.veff, num(result.veff, 2)], ["k", T.k, num(result.k, 2)], ["U", T.U, `${num(result.U, result.detailDecimals + 1)} ${result.resultUnit}`]] as const).map(([key, label, value]) => <div key={key} className="bg-surface px-3 py-2"><dt className="text-xs text-muted">{tip(key, label)}</dt><dd className="font-mono text-base font-semibold">{value}</dd></div>)}
                  </dl>
                  <div className="flex items-center gap-1 text-sm">
                    <span className="mr-auto text-muted">{T.precision}</span>
                    <Button size="icon" aria-label={T.less} disabled={!editable} onClick={() => step(-1)}><Minus className="h-4 w-4" /></Button>
                    <Select aria-label={T.precision} className="w-28" disabled={!editable} value={doc.precisionMode} onChange={(e) => set({ precisionMode: e.target.value })} options={[{ value: "auto", label: T.autoPrecision }, ...Array.from({ length: 9 }, (_, i) => ({ value: String(i), label: String(i) }))]} />
                    <Button size="icon" aria-label={T.more} disabled={!editable} onClick={() => step(1)}><Plus className="h-4 w-4" /></Button>
                  </div>
                  <div className="scroll-thin overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead><tr className="border-b border-line"><th className="py-2 pr-3 text-left font-medium text-muted">{T.quantity}</th>{doc.variables.map((v) => <th key={v} className="formula px-2 text-right font-semibold">{v}</th>)}</tr></thead>
                      <tbody>
                        {metricRows(result).map((m) => <tr key={m.key} className="border-b border-line/60"><th scope="row" className="h-10 whitespace-nowrap pr-3 text-left font-normal">{tip(m.key, m.label)}</th>{doc.variables.map((v) => <td key={v} className="whitespace-nowrap px-2 text-right font-mono">{m.value(v)}</td>)}</tr>)}
                        {result.correlationDetails.length > 0 && <tr><th scope="row" className="h-10 pr-3 text-left font-normal">{tip("r", T.rows.r)}</th><td colSpan={doc.variables.length} className="px-2 text-right font-mono">{correlationText(result)}</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </Card>
            <Card title={<Head n="05">{T.s05}</Head>}>
              <div className="mb-4 grid grid-cols-2 gap-4">{text("normMin", T.normFrom, { inputMode: "decimal", className: "font-mono" })}{text("normMax", T.normTo, { inputMode: "decimal", className: "font-mono" })}</div>
              {result ? <DecisionBanner result={result} /> : <p className="text-sm text-muted">{T.waiting}</p>}
              <div className="mt-2 flex gap-4 text-xs text-muted">{tip("pFrom", t.result.pFrom)}{tip("pTo", t.result.pTo)}</div>
            </Card>
            <Card title={T.rule}><div className="[&>div]:md:grid-cols-1"><CalcRule value={doc} disabled={!editable} onChange={(v) => set(v)} /></div></Card>
            {result && <Card title={<Head n="06">{T.s06}</Head>}><GumShares result={result} /></Card>}
          </div>
        </div>

        <div className="grid items-start gap-4 [&>*]:min-w-0 lg:grid-cols-2">
          {result && input && <Card title={T.mc}><MonteCarlo input={input} result={result} /></Card>}
          <Card title={T.history}>
            {p.revisions?.length > 0 && <div className="mb-4"><h3 className="mb-1 text-sm font-medium">{T.versions}</h3><ul className="space-y-1 text-sm">{p.revisions.map((r: any) => <li key={r.id}>{r.version}-{T.version}: {r.reason} <span className="text-muted">({date(r.createdAt)})</span></li>)}</ul></div>}
            <HistoryList items={(p.auditLogs ?? []).slice(0, 12).map((h: any) => ({ ...h, entityType: "" }))} />
          </Card>
        </div>
      </Page>
      <ProtocolPrint protocol={p} doc={doc} result={result} />
    </>
  );
}

/** Keeps what is being typed ("-0,") until it becomes a number. */
function NumberInput({ value, onChange, label, disabled }: { value: number | null; onChange: (v: number | null) => void; label: string; disabled?: boolean }) {
  const [text, setText] = useState(plain(value));
  useEffect(() => setText((s) => (Number(s.replace(",", ".")) === value && s.trim() ? s : plain(value))), [value]);
  return (
    <Input
      aria-label={label} disabled={disabled} className="w-24 font-mono" value={text} onBlur={() => setText(plain(value))}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value.replace(",", "."));
        if (!e.target.value.trim()) onChange(null);
        else if (Number.isFinite(n)) onChange(n);
      }}
    />
  );
}
