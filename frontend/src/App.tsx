import React, { useEffect, useState } from "react";
import { VerificationPanel } from "./components/VerificationPanel";
import {
  calculateGumApi,
  calculateVerificationApi,
  listProtocolsApi,
  saveProtocolApi,
} from "./services/api";
import {
  CorrelationPair,
  EquipmentItem,
  Executor,
  VariableMeta,
  VerificationPayload,
} from "./types/platform";

export function App() {
  const [date, setDate] = useState("2026-12-24");
  const [product, setProduct] = useState("Issiqlik izolyatsiya plitasi");
  const [normStd, setNormStd] = useState("GOST 15588-2014 p. 4,3");
  const [methodStd, setMethodStd] = useState("GOST 15588-2014 p. 7,5");

  const [executors, setExecutors] = useState<Executor[]>([
    { cat: "Sektor boshlig‘i", name: "Abdurashidov D.A." },
  ]);
  const [execCat, setExecCat] = useState("Yetakchi mutaxassis");
  const [execName, setExecName] = useState("");

  const [resultSymbol, setResultSymbol] = useState("X");
  const [resultUnit, setResultUnit] = useState("kPa");
  const [formula, setFormula] = useState("F*1000/(l*b)");
  const [variables, setVariables] = useState<string[]>(["F", "l", "b"]);

  const [equipment, setEquipment] = useState<EquipmentItem[]>([
    { param: "F", name: "Razrivnoy mashina", range: "0-1000", unit: "N", error: "0.36", mode: "pct" },
    { param: "l", name: "Lineyka", range: "0-300", unit: "mm", error: "0.06", mode: "pct" },
    { param: "b", name: "Shtangensirkul", range: "0-125", unit: "mm", error: "0.02", mode: "abs" },
  ]);

  const [meta, setMeta] = useState<Record<string, VariableMeta>>({
    F: { unit: "N", U: "0.36", k: "2", mode: "pct" },
    l: { unit: "mm", U: "0.06", k: "2", mode: "pct" },
    b: { unit: "mm", U: "0.02", k: "2", mode: "abs" },
  });

  const [rows, setRows] = useState<Array<Record<string, string>>>([
    { F: "93.8", l: "50", b: "50" },
    { F: "94.5", l: "51", b: "49" },
    { F: "96.8", l: "49", b: "51" },
  ]);

  const [correlations, setCorrelations] = useState<CorrelationPair[]>([
    { v1: "l", v2: "b" },
  ]);

  const [normMin, setNormMin] = useState("38.00");
  const [normMax, setNormMax] = useState("50.00");

  const [verification, setVerification] = useState<VerificationPayload>({
    method: {
      methodName: "GOST 15588-2014 (Egilish/siqilish mustahkamligi)",
      standardRef: "ISO/IEC 17025 7.2.2",
      unit: "kPa",
      referenceValue: 42.0,
      referenceUncertainty: 0.8,
      replicateMeasurements: [41.7, 42.2, 41.9, 42.1],
      maxAllowedBias: 2.0,
      maxAllowedRsdPct: 5.0,
      maxAllowedEn: 1.0,
      blankMeasurements: [0.02, 0.03, 0.01, 0.02],
      calibrationPoints: [
        { x: 10, y: 10.1 },
        { x: 25, y: 24.9 },
        { x: 50, y: 50.2 },
      ],
    },
    instrument: {
      instrumentName: "Razrivnoy mashina",
      serialNumber: "SN-2026-01",
      unit: "N",
      nominalValue: 100,
      indicatedMeasurements: [99.8, 100.1, 99.9, 100.0],
      referenceValue: 100.0,
      referenceExpandedU: 0.4,
      referenceK: 2,
      resolution: 0.1,
      maxPermissibleError: 1.5,
      requiredTurMin: 4,
    },
  });

  const [gumResult, setGumResult] = useState<any>(null);
  const [verResult, setVerResult] = useState<any>(null);
  const [savedProtocols, setSavedProtocols] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const buildGumPayload = () => {
    const numericMeta: Record<string, { unit: string; U: number; k: number; mode: "abs" | "pct" }> = {};
    variables.forEach((v) => {
      const m = meta[v] || { unit: "", U: "0", k: "2", mode: "abs" };
      numericMeta[v] = {
        unit: m.unit,
        U: Number(String(m.U).replace(",", ".")) || 0,
        k: Number(String(m.k).replace(",", ".")) || 2,
        mode: m.mode,
      };
    });
    const numericRows = rows.map((r) => {
      const obj: Record<string, number> = {};
      variables.forEach((v) => {
        obj[v] = Number(String(r[v] ?? "").replace(",", "."));
      });
      return obj;
    });
    return {
      resultSymbol,
      resultUnit,
      formula,
      variables,
      meta: numericMeta,
      rows: numericRows,
      correlations,
      normMin: normMin.trim() === "" ? null : Number(normMin.replace(",", ".")),
      normMax: normMax.trim() === "" ? null : Number(normMax.replace(",", ".")),
      precisionMode: "auto" as const,
    };
  };

  const runAllCalculations = async () => {
    setLoading(true);
    setMessage("");
    try {
      const [gum, ver] = await Promise.all([
        calculateGumApi(buildGumPayload()),
        calculateVerificationApi(verification),
      ]);
      setGumResult(gum);
      setVerResult(ver);
      setMessage("Hisob-kitoblar muvaffaqiyatli yangilandi.");
    } catch (e: any) {
      setMessage(e?.message || "Xatolik yuz berdi.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProtocol = async () => {
    try {
      await saveProtocolApi({
        date,
        product,
        normStd,
        methodStd,
        executors,
        resultSymbol,
        resultUnit,
        formula,
        variables,
        equipment,
        meta,
        rows,
        correlations,
        verification,
        gumResult,
        verResult,
      });
      const list = await listProtocolsApi();
      setSavedProtocols(list);
      setMessage("Bayonnoma PostgreSQL bazasiga saqlandi.");
    } catch (e: any) {
      setMessage(e?.message || "Saqlashda xato.");
    }
  };

  useEffect(() => {
    runAllCalculations();
    listProtocolsApi().then(setSavedProtocols).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen pb-14">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-300 px-6 py-3 no-print">
        <div className="max-w-7xl mx-auto flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-bold text-base text-slate-900">
            Noaniqlik va Verifikatsiya Web Platformasi
          </h1>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={runAllCalculations}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700"
            >
              Hisoblash
            </button>
            <button
              type="button"
              onClick={handleSaveProtocol}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
            >
              Bazaga saqlash
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800"
            >
              Chop etish / PDF
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 mt-6 space-y-6">
        {message && (
          <div className="px-4 py-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-sm font-medium no-print">
            {message}
          </div>
        )}

        {/* 00. Bayonnoma */}
        <section className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm space-y-4">
          <h2 className="font-bold text-sm uppercase text-slate-800">
            00. Bayonnoma ma’lumotlari
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Sana</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Mahsulot nomi</label>
              <input value={product} onChange={(e) => setProduct(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Norma standarti</label>
              <input value={normStd} onChange={(e) => setNormStd(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Sinov uslubi</label>
              <input value={methodStd} onChange={(e) => setMethodStd(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2 items-center no-print">
            <select value={execCat} onChange={(e) => setExecCat(e.target.value)} className="px-3 py-1.5 border rounded-lg text-sm">
              <option>Laboratoriya mudiri</option>
              <option>Sektor boshlig‘i</option>
              <option>Yetakchi mutaxassis</option>
              <option>1-toifali muhandis</option>
              <option>2-toifali muhandis</option>
            </select>
            <input
              placeholder="Mutaxassis F.I.Sh."
              value={execName}
              onChange={(e) => setExecName(e.target.value)}
              className="px-3 py-1.5 border rounded-lg text-sm flex-1 min-w-[200px]"
            />
            <button
              type="button"
              onClick={() => {
                if (!execName.trim()) return;
                setExecutors([...executors, { cat: execCat, name: execName.trim() }]);
                setExecName("");
              }}
              className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-sky-100 text-sky-900 border border-sky-300"
            >
              + Qo‘shish
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {executors.map((ex, i) => (
              <span key={i} className="px-3 py-1 rounded-full bg-slate-100 border text-xs font-semibold">
                {ex.cat} — {ex.name}
              </span>
            ))}
          </div>
        </section>

        {/* 01 & 02. Model va O'lchashlar */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm space-y-3">
            <h2 className="font-bold text-sm uppercase text-slate-800">01. Model (GUM)</h2>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Belgisi</label>
                <input value={resultSymbol} onChange={(e) => setResultSymbol(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Birligi</label>
                <input value={resultUnit} onChange={(e) => setResultUnit(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">O‘zgaruvchilar</label>
              <input
                value={variables.join(", ")}
                onChange={(e) =>
                  setVariables(e.target.value.split(",").map((s) => s.trim()).filter(Boolean))
                }
                className="w-full px-3 py-1.5 border rounded-lg text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Formula</label>
              <input value={formula} onChange={(e) => setFormula(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm font-mono" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Norma dan</label>
                <input value={normMin} onChange={(e) => setNormMin(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Norma gacha</label>
                <input value={normMax} onChange={(e) => setNormMax(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm font-mono" />
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 bg-white border border-slate-300 rounded-2xl p-5 shadow-sm space-y-3 overflow-x-auto">
            <h2 className="font-bold text-sm uppercase text-slate-800">02. Kirish o‘lchashlari</h2>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border p-2 text-left">№</th>
                  {variables.map((v) => (
                    <th key={v} className="border p-2 font-mono">{v}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, idx) => (
                  <tr key={idx}>
                    <td className="border p-2 text-slate-500">{idx + 1}</td>
                    {variables.map((v) => (
                      <td key={v} className="border p-1.5">
                        <input
                          value={r[v] ?? ""}
                          onChange={(e) => {
                            const next = [...rows];
                            next[idx] = { ...next[idx], [v]: e.target.value };
                            setRows(next);
                          }}
                          className="w-full px-2 py-1 border rounded text-center font-mono"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 04. GUM Natijasi + Sinov natijasi */}
        {gumResult && (
          <section className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm space-y-4">
            <h2 className="font-bold text-sm uppercase text-slate-800">
              04. Noaniqlik hisoblash natijalari (ISO/IEC Guide 98-3)
            </h2>
            <div
              className={`px-4 py-2.5 rounded-xl border font-bold flex items-center justify-between ${
                gumResult.decision.compliant
                  ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                  : "bg-rose-50 border-rose-300 text-rose-900"
              }`}
            >
              <span>
                Natija ({gumResult.y.toFixed(2)} {gumResult.resultUnit}): dan ={" "}
                {gumResult.decision.pFrom.toFixed(2)}%, gacha ={" "}
                {gumResult.decision.pTo.toFixed(2)}%
              </span>
              <span>{gumResult.decision.status}</span>
            </div>
            <div className="px-4 py-2 rounded-lg border-l-4 border-slate-900 bg-slate-50 font-extrabold text-xs uppercase tracking-wider">
              Sinov natijasi
            </div>
            <div className="px-5 py-3.5 rounded-xl bg-gradient-to-r from-emerald-100 to-sky-100 border border-emerald-300 flex items-center justify-between flex-wrap gap-2">
              <span className="text-lg font-bold text-emerald-950">{gumResult.resultSymbol} =</span>
              <span className="text-2xl font-extrabold font-mono text-slate-900">
                {gumResult.y.toFixed(gumResult.decimals)} ±{" "}
                {gumResult.U.toFixed(gumResult.decimals)} {gumResult.resultUnit}
              </span>
            </div>
          </section>
        )}

        {/* 06. Verifikatsiya (Metod va Qurilma) */}
        <VerificationPanel
          value={verification}
          onChange={setVerification}
          result={verResult}
          onCalculate={runAllCalculations}
          loading={loading}
        />

        {/* Saqlangan bayonnomalar */}
        <section className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm no-print">
          <h2 className="font-bold text-sm uppercase text-slate-800 mb-3">
            Saqlangan bayonnomalar ({savedProtocols.length})
          </h2>
          {savedProtocols.length === 0 ? (
            <p className="text-sm text-slate-500">Hali saqlangan bayonnoma yo‘q.</p>
          ) : (
            <ul className="divide-y text-sm">
              {savedProtocols.map((p) => (
                <li key={p.id} className="py-2 flex items-center justify-between">
                  <span>
                    <strong>{p.date}</strong> — {p.product || "Nomsiz mahsulot"} ({p.formula})
                  </span>
                  <span className="font-mono text-xs text-slate-500">{p.id}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
