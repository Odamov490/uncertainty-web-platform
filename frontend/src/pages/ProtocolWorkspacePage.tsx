import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  CoverageDistribution,
  EXECUTOR_CATEGORIES,
  FORMULA_PRESETS,
  type GumCalculationInput,
  TABLE_G1_NORMAL,
  TABLE_G1_RECTANGULAR,
  calculateGum,
  fmt,
  getEffectiveDecimals,
  parseNum,
  splitNumberTokens,
  sortExecutors,
  validateFormula,
} from "@shared/index";
import { type MetricRow, ProtocolPrintSheet } from "../components/ProtocolPrintSheet";
import { UncertaintyAnalysis } from "../components/UncertaintyAnalysis";
import { Badge, canReviewRole, canWriteRole, labelOf } from "../components/ui";
import { exportProtocolToXlsx } from "../utils/exportXlsx";
import { useAuth } from "../context/AuthContext";
import {
  changeProtocolStatusApi,
  downloadProtocolPdfApi,
  duplicateProtocolApi,
  getProtocolApi,
  listEquipmentApi,
  updateProtocolApi,
} from "../services/api";
import type {
  CorrelationPair,
  EquipmentCatalogItem,
  EquipmentItem,
  Executor,
  ProtocolFull,
  ProtocolStatus,
  VariableMetaInput,
} from "../types/platform";

function renderPrettyMathParts(sym: string, formula: string): React.ReactNode {
  const formatTokens = (s: string) =>
    s
      .replace(/\*/g, "·")
      .replace(/\//g, "÷")
      .replace(/\bpi\b/gi, "π")
      .replace(/\bsqrt\(/gi, "√(")
      .replace(/\bcbrt\(/gi, "³√(");

  const clean = formula.trim();
  let depth = 0;
  let slashPos = -1;
  let count = 0;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === "/" && depth === 0) {
      slashPos = i;
      count++;
    }
  }

  if (count === 1 && slashPos > 0 && slashPos < clean.length - 1) {
    return (
      <span className="inline-flex items-center gap-2 font-serif text-lg flex-wrap">
        <strong>{sym}</strong> =
        <span className="inline-flex flex-col items-center leading-tight text-base">
          <span className="border-b border-slate-900 px-1.5 pb-0.5">
            {formatTokens(clean.slice(0, slashPos).trim())}
          </span>
          <span className="px-1.5 pt-0.5">
            {formatTokens(clean.slice(slashPos + 1).trim())}
          </span>
        </span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 font-serif text-lg flex-wrap">
      <strong>{sym}</strong> = <span>{formatTokens(clean)}</span>
    </span>
  );
}

export function ProtocolWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [protocol, setProtocol] = useState<ProtocolFull | null>(null);
  const [catalog, setCatalog] = useState<EquipmentCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  // 00 Metadata
  const [date, setDate] = useState("");
  const [product, setProduct] = useState("");
  const [normStd, setNormStd] = useState("");
  const [methodStd, setMethodStd] = useState("");
  const [executors, setExecutors] = useState<Executor[]>([]);
  const [execCat, setExecCat] = useState<string>(EXECUTOR_CATEGORIES[2]);
  const [execName, setExecName] = useState("");

  // 01 Model
  const [resultSymbol, setResultSymbol] = useState("X");
  const [resultUnit, setResultUnit] = useState("kPa");
  const [varsText, setVarsText] = useState("F, l, b");
  const [variables, setVariables] = useState<string[]>(["F", "l", "b"]);
  const [formula, setFormula] = useState("F*1000/(l*b)");
  const formulaInputRef = useRef<HTMLInputElement | null>(null);

  // 01B Equipment
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);

  // 02 Measurements
  const [meta, setMeta] = useState<Record<string, VariableMetaInput>>({});
  const [rows, setRows] = useState<Array<Record<string, string>>>([]);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState("");

  // 03 Correlations
  const [correlations, setCorrelations] = useState<CorrelationPair[]>([]);

  // 04 Precision & Tooltip
  const [precisionMode, setPrecisionMode] = useState<string>("auto");
  const [coverageDistribution, setCoverageDistribution] = useState<CoverageDistribution>(
    "normal"
  );
  const [coverageProbability, setCoverageProbability] = useState<number>(95.45);
  const [tooltip, setTooltip] = useState<{ html: string; x: number; y: number } | null>(null);

  // 05 Decision rule
  const [normMin, setNormMin] = useState("");
  const [normMax, setNormMax] = useState("");

  const initializedRef = useRef(false);
  const lastSavedRef = useRef<string | null>(null);
  const pendingSaveRef = useRef<{ id: string; payload: unknown } | null>(null);

  const canEdit = canWriteRole(user?.role) && protocol?.status === "DRAFT";

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2400);
  }, []);

  const hydrateFromProtocol = (p: ProtocolFull) => {
    setProtocol(p);
    setDate(p.date || new Date().toLocaleDateString("sv-SE"));
    setProduct(p.product || "");
    setNormStd(p.normStd || "");
    setMethodStd(p.methodStd || "");
    setExecutors(p.executors.map((e) => ({ cat: e.cat, name: e.name })));
    setResultSymbol(p.resultSymbol || "X");
    setResultUnit(p.resultUnit || "");
    setVariables(p.variables.length ? p.variables : ["F", "l", "b"]);
    setVarsText((p.variables.length ? p.variables : ["F", "l", "b"]).join(", "));
    setFormula(p.formula || "");
    setEquipment(p.equipment || []);
    setMeta(p.meta || {});
    setRows(p.rows.length ? p.rows : [Object.fromEntries((p.variables || []).map((v) => [v, ""]))]);
    setCorrelations(p.correlations || []);
    setNormMin(p.normMin || "");
    setNormMax(p.normMax || "");
    setPrecisionMode(p.precisionMode || "auto");
    setCoverageDistribution(p.coverageDistribution);
    setCoverageProbability(p.coverageProbability);
    lastSavedRef.current = null;
    initializedRef.current = true;
  };

  useEffect(() => {
    if (!id) return;
    initializedRef.current = false;
    setLoading(true);
    setLoadError("");
    Promise.all([getProtocolApi(id), listEquipmentApi().catch(() => [])])
      .then(([p, eq]) => {
        hydrateFromProtocol(p);
        setCatalog(eq);
      })
      .catch((err: any) => setLoadError(err?.message || "Bayonnomani yuklashda xato"))
      .finally(() => setLoading(false));
  }, [id]);

  // Live formula validation using shared safe parser
  const liveFormulaCheck = useMemo(() => {
    const candidateVars = varsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return validateFormula(formula, candidateVars.length ? candidateVars : variables);
  }, [formula, varsText, variables]);

  const gumInput = useMemo<GumCalculationInput>(() => {
    const limit = (raw: string) => {
      const n = raw.trim() === "" ? NaN : parseNum(raw);
      return Number.isFinite(n) ? n : null;
    };
    return {
      resultSymbol: resultSymbol || "X",
      resultUnit,
      formula,
      variables,
      meta: Object.fromEntries(
        variables.map((v) => {
          const m = meta[v];
          return [
            v,
            {
              unit: m?.unit || "",
              U: parseNum(m?.U ?? "0") || 0,
              k: parseNum(m?.k ?? "2") || 2,
              mode: m?.mode === "pct" ? ("pct" as const) : ("abs" as const),
            },
          ];
        })
      ),
      rows: rows.map((r) => Object.fromEntries(variables.map((v) => [v, parseNum(r[v])]))),
      correlations,
      normMin: limit(normMin),
      normMax: limit(normMax),
      precisionMode: precisionMode === "auto" ? "auto" : Number(precisionMode),
      calcMode: "gum",
      coverageDistribution,
      coverageProbability,
    };
  }, [variables, meta, rows, correlations, formula, resultSymbol, resultUnit, normMin, normMax, precisionMode, coverageDistribution, coverageProbability]);

  const isBlank = rows.every((r) => variables.every((v) => !String(r[v] ?? "").trim()));
  // Locked documents show the stored result, not a recalculated one.
  const locked = protocol && protocol.status !== "DRAFT" ? protocol.lastResult : null;
  const { calcResult, calcError } = useMemo(() => {
    if (locked) return { calcResult: locked, calcError: "" };
    if (isBlank) return { calcResult: null, calcError: "" };
    try {
      return { calcResult: calculateGum(gumInput), calcError: "" };
    } catch (err: any) {
      return { calcResult: null, calcError: (err?.message as string) || "Hisoblash xatosi" };
    }
  }, [gumInput, locked, isBlank]);

  const buildPayload = useCallback(
    () => ({
      date,
      product,
      normStd,
      methodStd,
      resultSymbol,
      resultUnit,
      formula,
      variables,
      meta,
      equipment,
      rows,
      correlations,
      executors,
      normMin,
      normMax,
      precisionMode,
      coverageDistribution,
      coverageProbability,
    }),
    [
      date,
      product,
      normStd,
      methodStd,
      resultSymbol,
      resultUnit,
      formula,
      variables,
      meta,
      equipment,
      rows,
      correlations,
      executors,
      normMin,
      normMax,
      precisionMode,
      coverageDistribution,
      coverageProbability,
    ]
  );

  const saveToServer = useCallback(
    async (silent = false): Promise<boolean> => {
      if (!id || !canEdit) return true;
      const payload = buildPayload();
      setSaveState("saving");
      try {
        const updated = await updateProtocolApi(id, payload);
        lastSavedRef.current = JSON.stringify(payload);
        if (JSON.stringify(pendingSaveRef.current?.payload) === lastSavedRef.current) pendingSaveRef.current = null;
        setProtocol((current) => (current?.id === updated.id ? updated : current));
        setSaveState("saved");
        if (!silent) showToast("Bayonnoma saqlandi");
        return true;
      } catch (err: any) {
        setSaveState("error");
        showToast(err?.message || "Saqlashda xato");
        return false;
      }
    },
    [id, canEdit, buildPayload, showToast]
  );

  // Debounced autosave: only when the content really changed
  useEffect(() => {
    if (!initializedRef.current || !canEdit || !id) return;
    const payload = buildPayload();
    const json = JSON.stringify(payload);
    if (lastSavedRef.current === null) lastSavedRef.current = json;
    if (lastSavedRef.current === json) {
      pendingSaveRef.current = null;
      return;
    }
    pendingSaveRef.current = { id, payload };
    const timer = window.setTimeout(() => saveToServer(true), 1500);
    return () => window.clearTimeout(timer);
  }, [id, buildPayload, canEdit, saveToServer]);

  // Leaving the page before the autosave timer fires must not lose edits
  useEffect(
    () => () => {
      const pending = pendingSaveRef.current;
      pendingSaveRef.current = null;
      if (pending) updateProtocolApi(pending.id, pending.payload).catch(() => undefined);
    },
    [id]
  );

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (pendingSaveRef.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  // Formula keypad helpers
  const insertToken = (tok: string) => {
    const inp = formulaInputRef.current;
    const start = inp?.selectionStart ?? formula.length;
    const end = inp?.selectionEnd ?? formula.length;
    const next = formula.slice(0, start) + tok + formula.slice(end);
    setFormula(next);
    window.setTimeout(() => {
      if (!inp) return;
      inp.focus();
      let pos = start + tok.length;
      if (tok.endsWith("()")) pos -= 1;
      else if (tok === "min(,)" || tok === "max(,)") pos = start + 4;
      inp.setSelectionRange(pos, pos);
    }, 0);
  };

  const wrapOrInsert = (prefix: string, suffix: string) => {
    const inp = formulaInputRef.current;
    const start = inp?.selectionStart ?? formula.length;
    const end = inp?.selectionEnd ?? formula.length;
    const selected = formula.slice(start, end);
    const replacement = selected ? `${prefix}${selected}${suffix}` : `${prefix}${suffix}`;
    setFormula(formula.slice(0, start) + replacement + formula.slice(end));
    window.setTimeout(() => {
      if (!inp) return;
      inp.focus();
      const pos = selected ? start + replacement.length : start + prefix.length;
      inp.setSelectionRange(pos, pos);
    }, 0);
  };

  const insertFraction = () => {
    const inp = formulaInputRef.current;
    const start = inp?.selectionStart ?? formula.length;
    const end = inp?.selectionEnd ?? formula.length;
    const selected = formula.slice(start, end);
    const replacement = selected ? `(${selected})/` : "()/()";
    setFormula(formula.slice(0, start) + replacement + formula.slice(end));
    window.setTimeout(() => {
      if (!inp) return;
      inp.focus();
      const pos = selected ? start + replacement.length : start + 1;
      inp.setSelectionRange(pos, pos);
    }, 0);
  };

  const insertNthRoot = () => {
    const nVal = window.prompt("Ildiz darajasi n ni kiriting:", "4");
    if (nVal) wrapOrInsert(`nthroot(${nVal.trim()}, `, ")");
  };

  const backspaceFormula = () => {
    const inp = formulaInputRef.current;
    const start = inp?.selectionStart ?? formula.length;
    const end = inp?.selectionEnd ?? formula.length;
    if (start !== end) {
      setFormula(formula.slice(0, start) + formula.slice(end));
    } else if (start > 0) {
      setFormula(formula.slice(0, start - 1) + formula.slice(start));
    }
  };

  const applyModel = () => {
    const newVars = varsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const check = validateFormula(formula, newVars);
    if (!check.ok) {
      showToast(`Formula xato: ${check.error}`);
      return;
    }
    const nextMeta = { ...meta };
    newVars.forEach((v) => {
      if (!nextMeta[v]) nextMeta[v] = { unit: "", U: "0", k: "2", mode: "abs" };
    });
    const nextRows = rows.length
      ? rows.map((r) => Object.fromEntries(newVars.map((v) => [v, r[v] ?? ""])))
      : [Object.fromEntries(newVars.map((v) => [v, ""]))];
    const nextCorr = correlations.filter(
      (c) => newVars.includes(c.v1) && newVars.includes(c.v2) && c.v1 !== c.v2
    );
    setVariables(newVars);
    setMeta(nextMeta);
    setRows(nextRows);
    setCorrelations(nextCorr);
    showToast("Model qo‘llandi!");
  };

  const loadPreset = (key: string) => {
    const p = FORMULA_PRESETS.find((x) => x.key === key);
    if (!p) return;
    if (!isBlank && !window.confirm("Kiritilgan formula va o‘lchashlar namuna bilan almashtiriladi. Davom etasizmi?")) return;
    setResultSymbol(p.resultSymbol);
    setResultUnit(p.resultUnit);
    setVariables(p.variables);
    setVarsText(p.variables.join(", "));
    setFormula(p.formula);
    setEquipment(p.equipment.map((e) => ({ ...e })));
    setMeta({ ...p.meta });
    setRows(p.rows.map((r) => ({ ...r })));
    setCorrelations(p.correlations.map((c) => ({ ...c })));
    if (p.normStd) setNormStd(p.normStd);
    if (p.methodStd) setMethodStd(p.methodStd);
    if (p.normMin) setNormMin(p.normMin);
    if (p.normMax) setNormMax(p.normMax);
    showToast(`"${p.key}" namunasi yuklandi`);
  };

  const applyEquipmentToInputs = (silent = false) => {
    let applied = 0;
    const nextMeta = { ...meta };
    equipment.forEach((eq) => {
      const p = eq.param.trim();
      if (!p || !variables.includes(p)) return;
      nextMeta[p] = { ...(nextMeta[p] || { unit: "", U: "0", k: "2", mode: "abs" }) };
      if (eq.unit.trim()) nextMeta[p].unit = eq.unit.trim();
      if (eq.error.trim() !== "") nextMeta[p].U = eq.error.trim();
      nextMeta[p].mode = eq.mode === "pct" ? "pct" : "abs";
      applied++;
    });
    setMeta(nextMeta);
    if (!silent) {
      showToast(
        applied ? `${applied} ta kattalikka uskuna ma’lumoti qo‘llandi` : "Mos kattalik topilmadi"
      );
    }
  };

  const addFromCatalog = (catItem: EquipmentCatalogItem) => {
    setEquipment((prev) => [
      ...prev,
      {
        id: catItem.id,
        param: catItem.param,
        name: catItem.name,
        range: catItem.range,
        unit: catItem.unit,
        error: catItem.error,
        mode: catItem.mode,
        serialNumber: catItem.serialNumber,
      },
    ]);
    showToast(
      catItem.status === "ACTIVE"
        ? `"${catItem.name}" qo‘shildi`
        : `Diqqat: "${catItem.name}" — ${labelOf(catItem.status).toLowerCase()}`
    );
  };

  const handleImportCsv = () => {
    const lines = csvText
      .split(/\r?\n/)
      .filter((l) => l.trim());
    if (!lines.length) return;
    const parsedRows: Array<Record<string, string>> = [];
    for (const line of lines) {
      // Tabs and semicolons keep empty cells in place; otherwise decimal commas stay intact
      const sep = line.includes("\t") ? "\t" : line.includes(";") ? ";" : null;
      const cells = sep ? line.split(sep).map((c) => c.trim()) : splitNumberTokens(line);
      // skip header line if none of the cells look like numbers
      if (cells.every((c) => Number.isNaN(parseNum(c)))) continue;
      const obj: Record<string, string> = {};
      variables.forEach((v, idx) => {
        obj[v] = cells[idx] ?? "";
      });
      parsedRows.push(obj);
    }
    if (!parsedRows.length) {
      showToast("Sonli qatorlar topilmadi");
      return;
    }
    setRows(parsedRows);
    setShowCsvModal(false);
    setCsvText("");
    showToast(`${parsedRows.length} ta o‘lchov qatori import qilindi`);
  };

  const handleStatusChange = async (status: ProtocolStatus, reason = "") => {
    if (!id) return;
    try {
      if (canEdit && !(await saveToServer(true))) return;
      const updated = await changeProtocolStatusApi(id, status, reason);
      hydrateFromProtocol(updated);
      showToast(`Holat: ${labelOf(status)}`);
    } catch (err: any) {
      showToast(err?.message || "Holatni o‘zgartirishda xato");
    }
  };

  const openNewVersion = () => {
    const reason = window.prompt("Tasdiqlangan bayonnomaning yangi versiyasi ochiladi. Sababini yozing:");
    if (reason?.trim()) handleStatusChange("DRAFT", reason.trim());
  };

  const handleDuplicate = async () => {
    if (!id) return;
    try {
      if (canEdit && !(await saveToServer(true))) return;
      const copy = await duplicateProtocolApi(id);
      navigate(`/protocols/${copy.id}`);
    } catch (err: any) {
      showToast(err?.message || "Nusxalashda xato");
    }
  };

  const handleServerPdf = async () => {
    if (!id || !protocol) return;
    try {
      if (canEdit && !(await saveToServer(true))) return;
      await downloadProtocolPdfApi(id, protocol.code);
      showToast("PDF yuklab olindi");
    } catch (err: any) {
      showToast(err?.message || "PDF xatosi");
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const stepDecimals = (delta: number) => {
    if (!calcResult) return;
    const cur =
      precisionMode === "auto"
        ? getEffectiveDecimals(calcResult.U, "auto")
        : parseInt(precisionMode, 10);
    setPrecisionMode(String(Math.min(8, Math.max(0, cur + delta))));
  };

  const copyResults = () => {
    if (!calcResult) return;
    const dec = calcResult.decimals;
    const text = `${calcResult.resultSymbol} = ${fmt(calcResult.y, dec)} ± ${fmt(calcResult.U, dec)} ${calcResult.resultUnit} (uC = ${fmt(calcResult.uC, calcResult.detailDecimals)} ${calcResult.resultUnit}, k = ${fmt(calcResult.k, 2)})`;
    navigator.clipboard.writeText(text).then(() => showToast("Natija nusxalandi!"));
  };

  const showTip = (html: string, e: React.MouseEvent) => {
    setTooltip({ html, x: e.clientX + 14, y: e.clientY + 14 });
  };

  const sortedExecutors = useMemo(() => sortExecutors(executors), [executors]);

  if (loading) {
    return (
      <div className="max-w-[1400px] mx-auto px-5 py-10 text-center text-slate-500">
        Bayonnoma yuklanmoqda...
      </div>
    );
  }

  if (loadError || !protocol) {
    return (
      <div className="max-w-xl mx-auto px-5 py-12 text-center space-y-3">
        <div className="text-rose-700 font-bold">{loadError || "Bayonnoma topilmadi"}</div>
        <Link to="/protocols" className="text-sky-700 underline text-sm font-semibold">
          ← Bayonnomalar ro‘yxatiga qaytish
        </Link>
      </div>
    );
  }

  const unfitEquipment = catalog.filter((c) => c.status !== "ACTIVE" && equipment.some((e) => e.id === c.id));
  const dec = calcResult?.decimals ?? 4;
  const detailDec = calcResult?.detailDecimals ?? 4;

  const metricRows: MetricRow[] = calcResult
    ? [
        {
          label: "Birlik",
          mathHtml: "Birlik: 01B uskuna jadvalidagi birlik",
          render: (v) => meta[v]?.unit || "",
        },
        {
          label: "O‘rtacha (X_o‘rt)",
          mathHtml: "X<sub>o‘rt</sub> = (1/n) · ∑ X<sub>j</sub>",
          render: (v) => fmt(calcResult.stats[v]?.mean ?? NaN, detailDec),
        },
        {
          label: "n",
          mathHtml: "n = takroriy o‘lchashlar soni",
          render: (v) => String(calcResult.stats[v]?.n ?? 0),
        },
        {
          label: "u_A",
          mathHtml: "u<sub>A</sub> = s / √n",
          render: (v) => fmt(calcResult.stats[v]?.uA ?? NaN, detailDec + 1),
        },
        {
          label: "u_B = U/k",
          mathHtml: "u<sub>B</sub> = U<sub>asbob</sub> / k",
          render: (v) => fmt(calcResult.stats[v]?.uB ?? NaN, detailDec + 1),
        },
        {
          label: "u_i",
          mathHtml: "u<sub>i</sub> = √(u<sub>A</sub>² + u<sub>B</sub>²)",
          render: (v) => fmt(calcResult.stats[v]?.ui ?? NaN, detailDec + 1),
        },
        {
          label: "Sezgirlik (c_i)",
          mathHtml: `c<sub>i</sub> = ∂${calcResult.resultSymbol} / ∂x<sub>i</sub>`,
          render: (v) => fmt(calcResult.stats[v]?.ci ?? NaN, 4),
        },
        {
          label: "Hissa |c_i·u_i|",
          mathHtml: "u<sub>i</sub>(y) = |c<sub>i</sub> · u<sub>i</sub>|",
          render: (v) => fmt(calcResult.stats[v]?.contribution ?? NaN, detailDec + 1),
        },
      ]
    : [];

  return (
    <div className="pb-14">
      {/* Sticky Workspace Action Bar */}
      <div className="lg:sticky top-[56px] z-10 bg-white/95 backdrop-blur border-b border-slate-200 no-print">
        <div className="max-w-[1400px] mx-auto px-5 py-2 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap">
            <Link to="/protocols" className="text-xs font-semibold text-sky-700 hover:underline">
              ← Ro‘yxat
            </Link>
            <span className="font-mono font-bold text-sm text-slate-900">{protocol.code}</span>
            <Badge code={protocol.status} />
            {protocol.version > 1 && <span className="text-xs text-slate-500">{protocol.version}-versiya</span>}
            {canEdit && (
              <span className="text-[11px] text-slate-500">
                {saveState === "saving" && "Saqlanmoqda..."}
                {saveState === "saved" && "Saqlangan"}
                {saveState === "error" && "Saqlanmadi"}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {canEdit && (
              <button
                type="button"
                onClick={() => saveToServer(false)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                Saqlash
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => handleStatusChange("REVIEW")}
                className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold"
              >
                Tekshiruvga yuborish
              </button>
            )}
            {canReviewRole(user?.role) && protocol.status === "REVIEW" && (
              <button
                type="button"
                onClick={() => handleStatusChange("APPROVED")}
                className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800"
              >
                Tasdiqlash
              </button>
            )}
            {protocol.status === "REVIEW" && (canReviewRole(user?.role) || protocol.createdBy?.id === user?.id) && (
              <button
                type="button"
                onClick={() => handleStatusChange("DRAFT")}
                className="px-3 py-1.5 rounded-lg border border-rose-300 bg-white text-rose-800 text-xs font-semibold"
              >
                Qoralamaga qaytarish
              </button>
            )}
            {canReviewRole(user?.role) && protocol.status === "APPROVED" && (
              <button
                type="button"
                onClick={openNewVersion}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
              >
                Yangi versiya ochish
              </button>
            )}
            {user?.role === "ADMIN" && protocol.status !== "ARCHIVED" && (
              <button
                type="button"
                onClick={() => window.confirm("Bayonnoma arxivlansinmi? Arxivdan qaytarib bo‘lmaydi.") && handleStatusChange("ARCHIVED")}
                className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-800 text-xs font-semibold"
              >
                Arxivlash
              </button>
            )}
            {canWriteRole(user?.role) && (
              <button
                type="button"
                onClick={handleDuplicate}
                className="px-3 py-1.5 rounded-lg bg-sky-100 text-sky-900 border border-sky-300 text-xs font-semibold"
              >
                Nusxalash
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                if (canEdit && !(await saveToServer(true))) return;
                exportProtocolToXlsx({ ...protocol, ...buildPayload() }, calcResult);
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-semibold hover:bg-emerald-100"
            >
              Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={handleServerPdf}
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
            >
              PDF yuklab olish
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold hover:bg-slate-50"
            >
              Chop etish
            </button>
          </div>
        </div>
      </div>

      {/* Main Interactive Workspace (hidden when printing A4 protocol sheet) */}
      <div className="max-w-[1400px] mx-auto px-5 mt-5 space-y-5 no-print">
        {/* 00: BAYONNOMA MA'LUMOTLARI */}
        <section className="bg-white border border-slate-300 rounded-2xl shadow-sm">
          <div className="px-5 py-3 bg-gradient-to-r from-slate-50 to-sky-50 border-b border-slate-300 rounded-t-2xl flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wide text-slate-800">
              <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200 font-mono">00</span>
              Noaniqlik bayonnomasi ma’lumotlari
            </div>
          </div>
          <div className="p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Sana</label>
                <input type="date" disabled={!canEdit} value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mahsulot nomi</label>
                <input disabled={!canEdit} value={product} onChange={(e) => setProduct(e.target.value)} placeholder="Masalan: Issiqlik izolyatsiya plitasi" className="w-full px-3 py-1.5 border rounded-lg text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Norma standarti</label>
                <input disabled={!canEdit} value={normStd} onChange={(e) => setNormStd(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Sinov uslubi / metodi</label>
                <input disabled={!canEdit} value={methodStd} onChange={(e) => setMethodStd(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm" />
              </div>
            </div>

            {canEdit && (
              <div className="grid grid-cols-1 md:grid-cols-[220px_1fr_auto] gap-2 items-center">
                <select value={execCat} onChange={(e) => setExecCat(e.target.value)} className="px-3 py-1.5 border rounded-lg text-sm">
                  {EXECUTOR_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  value={execName}
                  onChange={(e) => setExecName(e.target.value)}
                  placeholder="Mutaxassis ism-familiyasi (masalan: Karimov S.F.)"
                  className="px-3 py-1.5 border rounded-lg text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!execName.trim()) return;
                    setExecutors((prev) => [...prev, { cat: execCat, name: execName.trim() }]);
                    setExecName("");
                  }}
                  className="px-3 py-1.5 rounded-lg bg-sky-100 text-sky-900 border border-sky-300 text-sm font-semibold"
                >
                  + Qo‘shish
                </button>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {sortedExecutors.length === 0 ? (
                <span className="text-xs text-slate-400">Hali mutaxassis qo‘shilmagan.</span>
              ) : (
                sortedExecutors.map((ex, i) => (
                  <span key={`${ex.cat}-${ex.name}-${i}`} className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-xs font-semibold">
                    <span>{ex.cat} — {ex.name}</span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          const origIdx = executors.findIndex(
                            (x) => x.cat === ex.cat && x.name === ex.name
                          );
                          if (origIdx >= 0) {
                            setExecutors((prev) => prev.filter((_, j) => j !== origIdx));
                          }
                        }}
                        className="text-rose-700 font-bold"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Main 2-column workspace */}
        <div className="grid grid-cols-1 xl:grid-cols-[420px_minmax(0,1fr)] gap-5 items-start">
          {/* LEFT RAIL: 01 Model + 03 Correlation */}
          <div className="space-y-5">
            {/* 01 MODEL */}
            <section className="bg-white border border-slate-300 rounded-2xl shadow-sm">
              <div className="px-4 py-3 bg-gradient-to-r from-slate-50 to-sky-50 border-b border-slate-300 rounded-t-2xl flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 font-bold text-xs uppercase text-slate-800">
                  <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200 font-mono">01</span>
                  Model (formula)
                </div>
                {canEdit && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      loadPreset(e.target.value);
                      e.target.value = "";
                    }}
                    className="px-2 py-1 rounded-lg bg-sky-50 border border-sky-300 text-xs font-semibold text-sky-900"
                  >
                    <option value="">Namuna...</option>
                    {FORMULA_PRESETS.map((p) => (
                      <option key={p.key} value={p.key}>{p.name}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="px-4 py-1.5 bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 font-semibold">
                Standart: ISO/IEC Guide 98-3
              </div>
              <div className="p-4 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Natija belgisi</label>
                    <input disabled={!canEdit} value={resultSymbol} onChange={(e) => setResultSymbol(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm font-mono" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Birligi</label>
                    <input disabled={!canEdit} value={resultUnit} onChange={(e) => setResultUnit(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Kirish kattaliklari (vergul bilan)</label>
                  <input disabled={!canEdit} value={varsText} onChange={(e) => setVarsText(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Formula ({resultSymbol || "X"} =)</label>
                  <div className="flex gap-2">
                    <input
                      ref={formulaInputRef}
                      disabled={!canEdit}
                      value={formula}
                      onChange={(e) => setFormula(e.target.value)}
                      className="flex-1 px-3 py-1.5 border rounded-lg text-sm font-mono"
                    />
                    {canEdit && (
                      <button
                        type="button"
                        onClick={applyModel}
                        className="px-3 py-1.5 rounded-lg bg-sky-100 text-sky-900 border border-sky-300 text-xs font-bold"
                      >
                        Qo‘llash
                      </button>
                    )}
                  </div>
                </div>

                {canEdit && (
                  <div className="grid grid-cols-7 gap-1">
                    {[
                      ["+", () => insertToken("+")],
                      ["−", () => insertToken("-")],
                      ["×", () => insertToken("*")],
                      ["÷", () => insertToken("/")],
                      ["a/b", insertFraction],
                      ["( )", () => wrapOrInsert("(", ")")],
                      ["xʸ", () => insertToken("^")],
                      ["x²", () => wrapOrInsert("", "^2")],
                      ["x³", () => wrapOrInsert("", "^3")],
                      ["√", () => wrapOrInsert("sqrt(", ")")],
                      ["³√", () => wrapOrInsert("cbrt(", ")")],
                      ["ⁿ√", insertNthRoot],
                      ["π", () => insertToken("pi")],
                      ["e", () => insertToken("e")],
                      ["|x|", () => wrapOrInsert("abs(", ")")],
                      ["exp", () => wrapOrInsert("exp(", ")")],
                      ["10ˣ", () => insertToken("10^")],
                      ["ln", () => wrapOrInsert("ln(", ")")],
                      ["lg", () => wrapOrInsert("lg(", ")")],
                      ["log₂", () => wrapOrInsert("log2(", ")")],
                      ["sin", () => wrapOrInsert("sin(", ")")],
                      ["cos", () => wrapOrInsert("cos(", ")")],
                      ["tan", () => wrapOrInsert("tan(", ")")],
                      ["asin", () => wrapOrInsert("asin(", ")")],
                      ["acos", () => wrapOrInsert("acos(", ")")],
                      ["atan", () => wrapOrInsert("atan(", ")")],
                      ["min", () => insertToken("min(,)")],
                      ["max", () => insertToken("max(,)")],
                      ["rnd", () => wrapOrInsert("round(", ")")],
                      ["C", () => setFormula("")],
                      ["⌫", backspaceFormula],
                    ].map(([label, handler]) => (
                      <button
                        key={label as string}
                        type="button"
                        onClick={handler as () => void}
                        className="py-1.5 rounded border border-slate-300 bg-slate-50 hover:bg-sky-100 text-xs font-semibold text-slate-800"
                      >
                        {label as string}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-1.5 flex-wrap text-xs text-slate-500">
                  <span>O‘zgaruvchilar:</span>
                  {variables.map((v) => (
                    <button
                      key={v}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => insertToken(v)}
                      className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 font-mono font-bold"
                    >
                      {v}
                    </button>
                  ))}
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-dashed border-sky-300 space-y-1.5">
                  <div className={`text-xs font-bold font-mono ${liveFormulaCheck.ok ? "text-emerald-700" : "text-rose-700"}`}>
                    {liveFormulaCheck.ok
                      ? `✔ ${resultSymbol || "X"} = ${formula.replace(/\*/g, "·").replace(/\//g, "÷")}`
                      : `✖ ${liveFormulaCheck.error}`}
                  </div>
                  <div>{renderPrettyMathParts(resultSymbol || "X", formula)}</div>
                </div>
              </div>
            </section>

            {/* 03 CORRELATION */}
            <section className="bg-white border border-slate-300 rounded-2xl shadow-sm">
              <div className="px-4 py-3 bg-gradient-to-r from-slate-50 to-sky-50 border-b border-slate-300 rounded-t-2xl flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-xs uppercase text-slate-800">
                  <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200 font-mono">03</span>
                  Korrelyatsiya
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      if (variables.length < 2) return showToast("Kamida 2 ta kattalik kerak!");
                      setCorrelations((prev) => [...prev, { v1: variables[0], v2: variables[1] }]);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold"
                  >
                    + Juftlik
                  </button>
                )}
              </div>
              <div className="p-4 space-y-2">
                {correlations.length === 0 ? (
                  <div className="text-xs text-slate-500">Korrelyatsiya juftligi yo‘q.</div>
                ) : (
                  correlations.map((c, i) => {
                    const detail = calcResult?.correlationDetails.find(
                      (d) => d.v1 === c.v1 && d.v2 === c.v2
                    );
                    return (
                      <div key={i} className="grid grid-cols-[1fr_auto_1fr_auto_auto] gap-1.5 items-center bg-slate-50 border border-slate-200 rounded-lg p-2">
                        <select
                          disabled={!canEdit}
                          value={c.v1}
                          onChange={(e) => {
                            const next = [...correlations];
                            next[i] = { ...next[i], v1: e.target.value };
                            setCorrelations(next);
                          }}
                          className="px-2 py-1 border rounded text-xs font-mono"
                        >
                          {variables.map((v) => <option key={v} value={v}>{v}</option>)}
                        </select>
                        <span className="text-[11px] text-slate-500">va</span>
                        <select
                          disabled={!canEdit}
                          value={c.v2}
                          onChange={(e) => {
                            const next = [...correlations];
                            next[i] = { ...next[i], v2: e.target.value };
                            setCorrelations(next);
                          }}
                          className="px-2 py-1 border rounded text-xs font-mono"
                        >
                          {variables.map((v) => <option key={v} value={v}>{v}</option>)}
                        </select>
                        <input
                          aria-label="Korrelyatsiya koeffitsienti r"
                          title="Bo‘sh qoldirilsa, r o‘lchashlardan hisoblanadi"
                          disabled={!canEdit}
                          type="number"
                          min={-1}
                          max={1}
                          step="any"
                          value={c.r ?? ""}
                          placeholder={detail ? fmt(detail.r, 3) : "Avto"}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const r = raw === "" ? null : Math.max(-1, Math.min(1, Number(raw)));
                            setCorrelations(correlations.map((x, j) => (j === i ? { ...x, r, auto: r === null } : x)));
                          }}
                          className="w-20 px-2 py-1 border rounded text-xs font-mono"
                        />
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => setCorrelations((prev) => prev.filter((_, j) => j !== i))}
                            className="w-7 h-7 rounded bg-rose-100 text-rose-800 font-bold"
                          >
                            −
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: 01B Equipment, 02 Measurements, 04 Results, 05 ILAC-G8 */}
          <div className="space-y-5">
            {/* 01B EQUIPMENT */}
            <section className="bg-white border border-slate-300 rounded-2xl shadow-sm">
              <div className="px-4 py-3 bg-gradient-to-r from-slate-50 to-sky-50 border-b border-slate-300 rounded-t-2xl flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 font-bold text-xs uppercase text-slate-800">
                  <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200 font-mono">01B</span>
                  Foydalanilgan o‘lchov uskunalari
                </div>
                {canEdit && (
                  <div className="flex items-center gap-2 flex-wrap">
                    {catalog.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const found = catalog.find((x) => x.id === e.target.value);
                          if (found) addFromCatalog(found);
                          e.target.value = "";
                        }}
                        className="px-2 py-1 rounded-lg border text-xs bg-white"
                      >
                        <option value="">Katalogdan qo‘shish...</option>
                        {catalog.filter((c) => c.status !== "RETIRED").map((c) => (
                          <option key={c.id} value={c.id}>
                            [{c.param}] {c.name} ({c.error}{c.mode === "pct" ? "%" : c.unit}){c.status !== "ACTIVE" ? ` — ${labelOf(c.status)}` : ""}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setEquipment((prev) => [
                          ...prev,
                          { param: variables[0] || "", name: "", range: "", unit: "", error: "", mode: "pct" },
                        ])
                      }
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                    >
                      + Uskuna
                    </button>
                    <button
                      type="button"
                      onClick={() => applyEquipmentToInputs(false)}
                      className="px-2.5 py-1 rounded-lg bg-sky-600 text-white text-xs font-bold hover:bg-sky-700"
                    >
                      02 ga qo‘llash
                    </button>
                  </div>
                )}
              </div>
              {unfitEquipment.length > 0 && (
                <div className="mx-4 mt-4 px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold">
                  Yaroqliligi tasdiqlanmagan uskuna ishlatilgan: {unfitEquipment.map((c) => `${c.name} (${labelOf(c.status).toLowerCase()})`).join(", ")}
                </div>
              )}
              <div className="p-4 overflow-x-auto">
                <table className="w-full min-w-[640px] text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b text-sky-800 font-mono">
                      <th className="p-2 text-left w-16">Kattalik</th>
                      <th className="p-2 text-left">Uskuna nomi</th>
                      <th className="p-2 w-24">Diapazon</th>
                      <th className="p-2 w-20">Birlik</th>
                      <th className="p-2 w-24">Xatolik</th>
                      <th className="p-2 w-20">Turi</th>
                      {canEdit && <th className="p-2 w-10"></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {equipment.map((eq, i) => (
                      <tr key={i} className="border-b border-slate-100">
                        <td className="p-1"><input disabled={!canEdit} value={eq.param} onChange={(e) => { const n = [...equipment]; n[i] = { ...n[i], param: e.target.value }; setEquipment(n); }} className="w-full px-2 py-1 border rounded font-mono" /></td>
                        <td className="p-1"><input disabled={!canEdit} value={eq.name} onChange={(e) => { const n = [...equipment]; n[i] = { ...n[i], name: e.target.value }; setEquipment(n); }} className="w-full px-2 py-1 border rounded" /></td>
                        <td className="p-1"><input disabled={!canEdit} value={eq.range} onChange={(e) => { const n = [...equipment]; n[i] = { ...n[i], range: e.target.value }; setEquipment(n); }} className="w-full px-2 py-1 border rounded font-mono" /></td>
                        <td className="p-1"><input disabled={!canEdit} value={eq.unit} onChange={(e) => { const n = [...equipment]; n[i] = { ...n[i], unit: e.target.value }; setEquipment(n); }} className="w-full px-2 py-1 border rounded font-mono" /></td>
                        <td className="p-1"><input disabled={!canEdit} value={eq.error} onChange={(e) => { const n = [...equipment]; n[i] = { ...n[i], error: e.target.value }; setEquipment(n); }} className="w-full px-2 py-1 border rounded font-mono" /></td>
                        <td className="p-1">
                          <select disabled={!canEdit} value={eq.mode} onChange={(e) => { const n = [...equipment]; n[i] = { ...n[i], mode: e.target.value as "abs" | "pct" }; setEquipment(n); }} className="w-full px-1 py-1 border rounded">
                            <option value="pct">%</option>
                            <option value="abs">{eq.unit || "abs"}</option>
                          </select>
                        </td>
                        {canEdit && (
                          <td className="p-1 text-center">
                            <button type="button" onClick={() => setEquipment((prev) => prev.filter((_, j) => j !== i))} className="w-7 h-7 rounded bg-rose-100 text-rose-800 font-bold">−</button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 02 MEASUREMENTS */}
            <section className="bg-white border border-slate-300 rounded-2xl shadow-sm">
              <div className="px-4 py-3 bg-gradient-to-r from-slate-50 to-sky-50 border-b border-slate-300 rounded-t-2xl flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 font-bold text-xs uppercase text-slate-800">
                  <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200 font-mono">02</span>
                  Kirish kattaliklari va o‘lchashlar
                </div>
                {canEdit && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCsvModal((v) => !v)}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                    >
                      CSV / Clipboard import
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRows((prev) => [...prev, Object.fromEntries(variables.map((v) => [v, ""]))])
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold"
                    >
                      + Qator
                    </button>
                  </div>
                )}
              </div>
              {showCsvModal && (
                <div className="p-4 bg-sky-50 border-b border-sky-200 space-y-2">
                  <div className="text-xs font-semibold text-sky-900">
                    Excel/CSV dan ma’lumotni joylang (ustunlar tartibi: <span className="font-mono">{variables.join(", ")}</span>)
                  </div>
                  <textarea
                    rows={4}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    placeholder={`93.8\t50\t50\n94.5\t51\t49`}
                    className="w-full p-2 border rounded-lg font-mono text-xs bg-white"
                  />
                  <div className="flex gap-2 justify-end">
                    <button type="button" onClick={() => setShowCsvModal(false)} className="px-3 py-1 rounded border bg-white text-xs font-semibold">Bekor</button>
                    <button type="button" onClick={handleImportCsv} className="px-3 py-1 rounded bg-sky-600 text-white text-xs font-bold">Import qilish</button>
                  </div>
                </div>
              )}
              <div className="p-4 overflow-x-auto">
                <table className="w-full text-xs border-collapse" style={{ minWidth: 100 + variables.length * 130 }}>
                  <thead>
                    <tr className="bg-slate-50 border-b text-sky-800 font-mono">
                      <th className="p-2 w-20"></th>
                      {variables.map((v) => (
                        <th key={v} className="p-2 text-center">{v}</th>
                      ))}
                      {canEdit && <th className="p-2 w-10"></th>}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="p-1.5 text-right text-slate-500 font-semibold">U asbob</td>
                      {variables.map((v) => {
                        const m = meta[v] || { unit: "", U: "0", k: "2", mode: "abs" };
                        return (
                          <td key={v} className="p-1">
                            <div className="flex gap-1">
                              <input
                                disabled={!canEdit}
                                value={m.U}
                                onChange={(e) =>
                                  setMeta({ ...meta, [v]: { ...m, U: e.target.value } })
                                }
                                className="w-full px-1.5 py-1 border rounded text-center font-mono"
                              />
                              <select
                                disabled={!canEdit}
                                value={m.mode}
                                onChange={(e) =>
                                  setMeta({
                                    ...meta,
                                    [v]: { ...m, mode: e.target.value as "abs" | "pct" },
                                  })
                                }
                                className="px-1 py-1 border rounded text-[11px]"
                              >
                                <option value="abs">{m.unit || "abs"}</option>
                                <option value="pct">%</option>
                              </select>
                            </div>
                          </td>
                        );
                      })}
                      {canEdit && <td></td>}
                    </tr>
                    <tr className="border-b border-slate-300">
                      <td className="p-1.5 text-right text-slate-500 font-semibold">k</td>
                      {variables.map((v) => {
                        const m = meta[v] || { unit: "", U: "0", k: "2", mode: "abs" };
                        return (
                          <td key={v} className="p-1 pb-2">
                            <input
                              disabled={!canEdit}
                              value={m.k}
                              onChange={(e) =>
                                setMeta({ ...meta, [v]: { ...m, k: e.target.value } })
                              }
                              className="w-full px-2 py-1 border rounded text-center font-mono"
                            />
                          </td>
                        );
                      })}
                      {canEdit && <td></td>}
                    </tr>
                    {rows.map((r, i) => (
                      <tr key={i}>
                        <td className="p-1.5 text-right text-slate-500 font-semibold">{i + 1}</td>
                        {variables.map((v) => (
                          <td key={v} className="p-1">
                            <input
                              disabled={!canEdit}
                              value={r[v] ?? ""}
                              onChange={(e) => {
                                const next = [...rows];
                                next[i] = { ...next[i], [v]: e.target.value };
                                setRows(next);
                              }}
                              className="w-full px-2 py-1 border rounded text-center font-mono"
                            />
                          </td>
                        ))}
                        {canEdit && (
                          <td className="p-1 text-center">
                            {rows.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setRows((prev) => prev.filter((_, j) => j !== i))}
                                className="w-7 h-7 rounded bg-rose-100 text-rose-800 font-bold"
                              >
                                −
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 04 RESULTS */}
            <section className="bg-white border border-slate-300 rounded-2xl shadow-sm">
              <div className="px-4 py-3 bg-gradient-to-r from-slate-50 to-sky-50 border-b border-slate-300 rounded-t-2xl flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 font-bold text-xs uppercase text-slate-800">
                  <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200 font-mono">04</span>
                  Hisoblash natijalari (ISO/IEC Guide 98-3)
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    disabled={!canEdit}
                    value={`${coverageDistribution}:${coverageProbability}`}
                    onChange={(e) => {
                      const [dist, pStr] = e.target.value.split(":");
                      setCoverageDistribution(dist as CoverageDistribution);
                      setCoverageProbability(Number(pStr));
                    }}
                    className="px-2 py-1 rounded-lg bg-slate-50 border border-slate-300 text-xs font-semibold"
                    title="Qamrov koeffitsienti k (G.1-jadval)"
                  >
                    <optgroup label="Normal taqsimot (G.1-jadval)">
                      {TABLE_G1_NORMAL.map((row) => (
                        <option key={`n-${row.p}`} value={`normal:${row.p}`}>
                          Normal {row.label}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="To‘g‘ri burchakli (G.1 izoh)">
                      {TABLE_G1_RECTANGULAR.map((row) => (
                        <option key={`r-${row.p}`} value={`rectangular:${row.p}`}>
                          To‘g‘ri b. {row.label}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <div className="inline-flex items-center gap-1 bg-slate-50 border border-slate-300 rounded-lg px-2 py-0.5 text-xs">
                    <span className="text-slate-500">Aniqlik:</span>
                    <button type="button" disabled={!canEdit} aria-label="Xonani kamaytirish" onClick={() => stepDecimals(-1)} className="px-1.5 font-bold">−</button>
                    <select disabled={!canEdit} value={precisionMode} onChange={(e) => setPrecisionMode(e.target.value)} className="bg-transparent font-semibold text-xs">
                      <option value="auto">Avto</option>
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                        <option key={n} value={String(n)}>{n} xona</option>
                      ))}
                    </select>
                    <button type="button" disabled={!canEdit} aria-label="Xonani oshirish" onClick={() => stepDecimals(1)} className="px-1.5 font-bold">+</button>
                  </div>
                  <button
                    type="button"
                    onClick={copyResults}
                    className="px-3 py-1 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold"
                  >
                    Nusxalash
                  </button>
                </div>
              </div>
              <div className="p-4 space-y-4">
                {!calcResult && !calcError && (
                  <p className="text-sm text-slate-500">O‘lchashlarni kiriting, natija shu yerda chiqadi.</p>
                )}
                {calcError && (
                  <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                    {calcError}
                  </div>
                )}
                {calcResult && calcResult.warnings && calcResult.warnings.length > 0 && (
                  <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold space-y-0.5">
                    {calcResult.warnings.map((w, idx) => (
                      <div key={idx}>⚠ {w}</div>
                    ))}
                  </div>
                )}
                {calcResult && (
                  <>
                    <div className="px-5 py-3.5 rounded-xl bg-gradient-to-r from-emerald-100 to-sky-100 border border-emerald-300 flex items-center justify-between flex-wrap gap-2">
                      <span className="text-lg font-bold text-emerald-950">{calcResult.resultSymbol} =</span>
                      <span className="text-2xl font-extrabold font-mono text-slate-900">
                        {fmt(calcResult.y, dec)} ± {fmt(calcResult.U, dec)} {calcResult.resultUnit}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-[11px] text-slate-500">Standart u_c(y)</div>
                        <div className="font-mono font-bold text-sm mt-0.5">{fmt(calcResult.uC, detailDec + 1)} {calcResult.resultUnit}</div>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-[11px] text-slate-500">Erkinlik ν_eff</div>
                        <div className="font-mono font-bold text-sm mt-0.5">{Number.isFinite(calcResult.veff) ? fmt(calcResult.veff, 2) : "∞"}</div>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-[11px] text-slate-500">
                          Qamrov k (P={calcResult.coverageProbability}%)
                        </div>
                        <div className="font-mono font-bold text-sm mt-0.5">{fmt(calcResult.k, 2)}</div>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-[11px] text-slate-500">Kengaytirilgan U</div>
                        <div className="font-mono font-bold text-sm mt-0.5">{fmt(calcResult.U, detailDec + 1)} {calcResult.resultUnit}</div>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border border-slate-200 border-collapse">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="p-2 border text-left">Ko‘rsatkich</th>
                            {variables.map((v) => (
                              <th key={v} className="p-2 border font-mono text-center">{v}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {metricRows.map((m) => (
                            <tr key={m.label} className="hover:bg-sky-50">
                              <td
                                className="p-2 border font-bold cursor-help whitespace-nowrap"
                                onMouseEnter={(e) => showTip(m.mathHtml, e)}
                                onMouseMove={(e) => showTip(m.mathHtml, e)}
                                onMouseLeave={() => setTooltip(null)}
                              >
                                {m.label}
                              </td>
                              {variables.map((v) => (
                                <td key={v} className="p-2 border text-center font-mono">
                                  {m.render(v)}
                                </td>
                              ))}
                            </tr>
                          ))}
                          <tr className="bg-slate-50 font-semibold">
                            <td
                              className="p-2 border font-bold cursor-help"
                              onMouseEnter={(e) => showTip("r(x<sub>i</sub>, x<sub>j</sub>) = ∑Δx<sub>i</sub>Δx<sub>j</sub> / √(∑Δx<sub>i</sub>²·∑Δx<sub>j</sub>²)", e)}
                              onMouseMove={(e) => showTip("r(x<sub>i</sub>, x<sub>j</sub>) = ∑Δx<sub>i</sub>Δx<sub>j</sub> / √(∑Δx<sub>i</sub>²·∑Δx<sub>j</sub>²)", e)}
                              onMouseLeave={() => setTooltip(null)}
                            >
                              Korrelyatsiya (r)
                            </td>
                            <td colSpan={variables.length} className="p-2 border font-mono">
                              {calcResult.correlationDetails.length
                                ? `${calcResult.correlationDetails.map((d) => `r(${d.v1},${d.v2}) = ${fmt(d.r, 3)}`).join(", ")} | ∑ = ${fmt(calcResult.covSum, detailDec + 2)}`
                                : "Juftlik yo‘q | ∑ = 0"}
                            </td>
                          </tr>
                          <tr className="bg-emerald-50 font-bold text-emerald-950">
                            <td
                              className="p-2 border cursor-help"
                              onMouseEnter={(e) => showTip("u<sub>c</sub>(y) = √(∑(c<sub>i</sub>·u<sub>i</sub>)² + 2∑c<sub>i</sub>u<sub>A,i</sub>c<sub>j</sub>u<sub>A,j</sub>r<sub>ij</sub>), U = k·u<sub>c</sub>", e)}
                              onMouseMove={(e) => showTip("u<sub>c</sub>(y) = √(∑(c<sub>i</sub>·u<sub>i</sub>)² + 2∑c<sub>i</sub>u<sub>A,i</sub>c<sub>j</sub>u<sub>A,j</sub>r<sub>ij</sub>), U = k·u<sub>c</sub>", e)}
                              onMouseLeave={() => setTooltip(null)}
                            >
                              Umumiy xatolik
                            </td>
                            <td colSpan={variables.length} className="p-2 border font-mono">
                              u_c = {fmt(calcResult.uC, detailDec + 1)} {calcResult.resultUnit} | U = ±{fmt(calcResult.U, detailDec + 1)} {calcResult.resultUnit} (k = {fmt(calcResult.k, 2)})
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* 05 ILAC-G8 */}
            <section className="bg-white border border-slate-300 rounded-2xl shadow-sm">
              <div className="px-4 py-3 bg-gradient-to-r from-slate-50 to-sky-50 border-b border-slate-300 rounded-t-2xl font-bold text-xs uppercase text-slate-800 flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200 font-mono">05</span>
                Me’yoriy talablar va qaror qabul qilish (ILAC-G8 / ППР)
              </div>
              <div className="p-4 space-y-3">
                <table className="w-full text-sm border border-slate-300 border-collapse">
                  <tbody>
                    <tr>
                      <td rowSpan={2} className="border p-2.5 bg-slate-50 font-semibold w-[44%]">
                        Natijalar bo‘yicha me’yoriy talablar
                      </td>
                      <td className="border p-2 text-center bg-slate-50 text-slate-600 font-semibold w-[16%]">dan</td>
                      <td className="border p-1.5">
                        <input disabled={!canEdit} value={normMin} onChange={(e) => setNormMin(e.target.value)} placeholder="—" className="w-full px-2 py-1 border rounded text-center font-mono font-bold" />
                      </td>
                    </tr>
                    <tr>
                      <td className="border p-2 text-center bg-slate-50 text-slate-600 font-semibold">gacha</td>
                      <td className="border p-1.5">
                        <input disabled={!canEdit} value={normMax} onChange={(e) => setNormMax(e.target.value)} placeholder="—" className="w-full px-2 py-1 border rounded text-center font-mono font-bold" />
                      </td>
                    </tr>
                    <tr>
                      <td rowSpan={2} className="border p-2.5 bg-slate-50 font-semibold">
                        Qaror qabul qilish qoidalari: <strong>ППР</strong>
                      </td>
                      <td
                        className="border p-2 text-center bg-slate-50 text-slate-600 font-semibold cursor-help"
                        onMouseEnter={(e) => showTip("P<sub>dan</sub> = [1 − Φ((T<sub>L</sub> − y)/u<sub>c</sub>)] × 100%", e)}
                        onMouseLeave={() => setTooltip(null)}
                      >
                        dan
                      </td>
                      <td className="border p-2 text-center font-mono font-bold bg-slate-50">
                        {calcResult && calcResult.decision.normMin !== null
                          ? `${fmt(calcResult.decision.pFrom, 2).replace(".", ",")}%`
                          : "—"}
                      </td>
                    </tr>
                    <tr>
                      <td
                        className="border p-2 text-center bg-slate-50 text-slate-600 font-semibold cursor-help"
                        onMouseEnter={(e) => showTip("P<sub>gacha</sub> = Φ((T<sub>U</sub> − y)/u<sub>c</sub>) × 100%", e)}
                        onMouseLeave={() => setTooltip(null)}
                      >
                        gacha
                      </td>
                      <td className="border p-2 text-center font-mono font-bold bg-slate-50">
                        {calcResult && calcResult.decision.normMax !== null
                          ? `${fmt(calcResult.decision.pTo, 2).replace(".", ",")}%`
                          : "—"}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {calcResult && (calcResult.decision.normMin !== null || calcResult.decision.normMax !== null) && (
                  <div
                    className={`px-4 py-3 rounded-xl border font-bold flex items-center justify-between flex-wrap gap-2 ${
                      calcResult.decision.compliant
                        ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                        : "bg-rose-50 border-rose-300 text-rose-900"
                    }`}
                  >
                    <span className="text-sm">
                      Natija: {fmt(calcResult.y, dec)} {calcResult.resultUnit}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-white/80 text-xs uppercase tracking-wider">
                      {labelOf(calcResult.decision.status)}
                    </span>
                  </div>
                )}
              </div>
            </section>

            {calcResult && <UncertaintyAnalysis input={gumInput} result={calcResult} />}

            {protocol.revisions.length > 0 && (
              <section className="bg-white border border-slate-300 rounded-2xl p-4">
                <h2 className="text-xs font-bold uppercase text-slate-600">Oldingi versiyalar</h2>
                <ul className="mt-2 divide-y text-xs">
                  {protocol.revisions.map((r) => (
                    <li key={r.id} className="py-1.5 flex justify-between gap-3">
                      <span><strong>{r.version}-versiya</strong> — {r.reason}</span>
                      <span className="text-slate-500 font-mono whitespace-nowrap">{r.createdAt.slice(0, 10)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Audit History */}
            {protocol.auditLogs.length > 0 && (
              <details className="bg-white border border-slate-300 rounded-2xl p-4 shadow-sm">
                <summary className="text-xs font-bold uppercase text-slate-600 cursor-pointer">
                  Audit tarixi ({protocol.auditLogs.length})
                </summary>
                <ul className="mt-3 divide-y text-xs">
                  {protocol.auditLogs.map((log) => (
                    <li key={log.id} className="py-1.5 flex items-center justify-between gap-2">
                      <span>
                        <strong className="font-mono">{log.action}</strong> —{" "}
                        {log.user?.fullName || "Tizim"}
                      </span>
                      <span className="text-slate-400 font-mono">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        </div>
      </div>

      <ProtocolPrintSheet
        code={protocol.code}
        status={protocol.status}
        version={protocol.version}
        verifyToken={protocol.verifyToken}
        date={date}
        product={product}
        normStd={normStd}
        methodStd={methodStd}
        resultSymbol={resultSymbol}
        formula={formula}
        variables={variables}
        meta={meta}
        equipment={equipment}
        rows={rows}
        executors={sortedExecutors}
        result={calcResult}
        metricRows={metricRows}
      />

      {/* Hover Tooltip */}
      {tooltip && (
        <div
          className="fixed z-50 pointer-events-none bg-slate-900 text-slate-50 border border-sky-400 rounded-xl px-3 py-2 text-sm font-serif shadow-xl max-w-md no-print"
          style={{ left: tooltip.x, top: tooltip.y }}
          dangerouslySetInnerHTML={{ __html: tooltip.html }}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-2 rounded-full bg-emerald-700 text-white text-xs font-bold shadow-lg no-print">
          {toast}
        </div>
      )}
    </div>
  );
}
