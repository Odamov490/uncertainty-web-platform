import { useEffect, useState } from "react";
import {
  calcIntermediatePrecision,
  calcLinearity,
  calcLodLoq,
  calcRepeatability,
  calcTrueness,
  calcValidationUncertainty,
  fmt,
  parseNum,
} from "@shared/index";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { QrCodeBox } from "../components/QrCodeBox";
import { useAuth } from "../context/AuthContext";
import {
  createMeVerificationApi,
  listMeVerificationsApi,
  listTemplatesApi,
  meVerificationActionApi,
} from "../services/api";

const parseNumList = (raw: string) =>
  raw
    .split(/[\t,;\s]+/)
    .map((s) => parseNum(s))
    .filter(Number.isFinite);

export function MethodVerificationsPage() {
  const { user } = useAuth();
  const canWrite = user?.role !== "VIEWER";
  const canReview = user?.role === "ADMIN" || user?.role === "METROLOGIST" || user?.role === "REVIEWER";

  const [templates, setTemplates] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [methodTemplateId, setMethodTemplateId] = useState("");
  const [methodStandard, setMethodStandard] = useState("GOST 15588-2014");
  const [analyte, setAnalyte] = useState("");
  const [matrix, setMatrix] = useState("");

  // B1-B5 inputs
  const [repText, setRepText] = useState("10.12, 10.08, 10.15, 10.11, 10.09, 10.14, 10.10, 10.13, 10.07, 10.12");
  const [sigmaR, setSigmaR] = useState("0.03");
  const [maxRsdPct, setMaxRsdPct] = useState("5");
  const [groupsText, setGroupsText] = useState("10.12, 10.08, 10.15\n10.11, 10.09, 10.14");
  const [muRef, setMuRef] = useState("10.00");
  const [uRef, setURef] = useState("0.02");
  const [recMin, setRecMin] = useState("90");
  const [recMax, setRecMax] = useState("110");
  const [calText, setCalText] = useState("1\t0.101\n2\t0.198\n3\t0.305\n4\t0.399\n5\t0.502\n6\t0.598");
  const [minR2, setMinR2] = useState("0.995");
  const [blankText, setBlankText] = useState("");

  const [results, setResults] = useState<any>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const load = async () => {
    const [tpls, recs] = await Promise.all([listTemplatesApi(), listMeVerificationsApi()]);
    setTemplates(tpls);
    setRecords(recs);
  };

  useEffect(() => {
    load().catch((e: any) => setError(e?.message || "Yuklashda xato"));
  }, []);

  const calculateAll = () => {
    setError("");
    try {
      const repVals = parseNumList(repText);
      const b1 = calcRepeatability({
        values: repVals,
        sigmaR: sigmaR.trim() ? parseNum(sigmaR) : null,
        maxRsdPct: maxRsdPct.trim() ? parseNum(maxRsdPct) : null,
      });

      let b2: any = null;
      const groups = groupsText
        .split(/\r?\n/)
        .map((line) => parseNumList(line))
        .filter((g) => g.length >= 2);
      if (groups.length >= 2) {
        b2 = calcIntermediatePrecision({ groups, maxRsdIpPct: maxRsdPct.trim() ? parseNum(maxRsdPct) : null });
      }

      const b3 = calcTrueness({
        values: repVals,
        muRef: parseNum(muRef),
        uRef: parseNum(uRef),
        kRef: 2,
        recoveryMin: recMin.trim() ? parseNum(recMin) : null,
        recoveryMax: recMax.trim() ? parseNum(recMax) : null,
      });

      const calPairs = calText
        .split(/\r?\n/)
        .map((l) => l.trim().split(/[\t,;]+/).map(parseNum))
        .filter((p) => p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
      const b4 = calPairs.length >= 3
        ? calcLinearity({
            x: calPairs.map((p) => p[0]),
            y: calPairs.map((p) => p[1]),
            minR2: minR2.trim() ? parseNum(minR2) : null,
          })
        : null;

      const blankVals = parseNumList(blankText);
      const b5 = b4
        ? calcLodLoq({ method: "linearity", syx: b4.syx, slope: b4.slope })
        : blankVals.length >= 2
          ? calcLodLoq({ method: "blank", blankValues: blankVals })
          : null;

      const uRwPct = b2 ? b2.rsdIP : b1.rsdPct;
      const biasPct = parseNum(muRef) !== 0 ? (Math.abs(b3.bias) / Math.abs(parseNum(muRef))) * 100 : null;
      const uRefPct = parseNum(muRef) !== 0 ? (Math.abs(parseNum(uRef)) / Math.abs(parseNum(muRef))) * 100 : null;
      const b6 = calcValidationUncertainty({ uRwPct, biasPct, uRefPct, nominalValue: parseNum(muRef), k: 2 });

      const allOk = b1.compliant && (b2 ? b2.compliant : true) && b3.compliant && (b4 ? b4.compliant : true);
      const res = { b1, b2, b3, b4, b5, b6, conclusion: allOk ? "MUVOFIQ" : "MUVOFIQ_EMAS" };
      setResults(res);
      return res;
    } catch (err: any) {
      setError(err?.message || "Hisoblash xatosi");
      return null;
    }
  };

  const handleSave = async () => {
    const calc = calculateAll();
    if (!calc) return;
    try {
      await createMeVerificationApi({
        methodTemplateId: methodTemplateId || null,
        methodStandard,
        analyte,
        matrix,
        blocks: { repText, groupsText, muRef, uRef, calText, blankText },
        criteria: { sigmaR, maxRsdPct, recMin, recMax, minR2 },
        result: calc,
        conclusion: calc.conclusion,
      });
      setMsg("Metod verifikatsiyasi saqlandi!");
      load();
    } catch (err: any) {
      setError(err?.message || "Saqlashda xato");
    }
  };

  const doAction = async (id: string, action: "submit" | "approve" | "reject" | "duplicate") => {
    try {
      await meVerificationActionApi(id, action);
      setMsg(`Amal bajarildi: ${action}`);
      load();
    } catch (err: any) {
      setError(err?.message || "Amalda xato");
    }
  };

  return (
    <div className="max-w-[1350px] mx-auto px-5 py-6 space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Metod verifikatsiyasi (B1–B6)</h1>
        <p className="text-xs text-slate-500">
          Takrorlanuvchanlik, oraliq aniqlik (ANOVA), to‘g‘rilik, chiziqlilik, LOD/LOQ va Nordtest TR 537 noaniqlik
        </p>
      </div>

      {error && <div className="px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">{error}</div>}
      {msg && <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{msg}</div>}

      {canWrite && (
        <section className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Usul shabloni</label>
              <select value={methodTemplateId} onChange={(e) => setMethodTemplateId(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm">
                <option value="">(Tanlanmagan)</option>
                {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Standart</label><input value={methodStandard} onChange={(e) => setMethodStandard(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm" /></div>
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Ko‘rsatkich / analit</label><input value={analyte} onChange={(e) => setAnalyte(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm" /></div>
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Matritsa / namuna</label><input value={matrix} onChange={(e) => setMatrix(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm" /></div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="p-3 rounded-xl border bg-slate-50 space-y-2">
              <div className="font-bold text-sky-900">B1 & B3: Takrorlanuvchanlik va To‘g‘rilik</div>
              <textarea rows={2} value={repText} onChange={(e) => setRepText(e.target.value)} className="w-full p-2 border rounded font-mono bg-white" />
              <div className="grid grid-cols-4 gap-2">
                <div><label>sigma_r</label><input value={sigmaR} onChange={(e) => setSigmaR(e.target.value)} className="w-full px-2 py-1 border rounded font-mono bg-white" /></div>
                <div><label>Max RSD%</label><input value={maxRsdPct} onChange={(e) => setMaxRsdPct(e.target.value)} className="w-full px-2 py-1 border rounded font-mono bg-white" /></div>
                <div><label>mu_ref</label><input value={muRef} onChange={(e) => setMuRef(e.target.value)} className="w-full px-2 py-1 border rounded font-mono bg-white" /></div>
                <div><label>u_ref</label><input value={uRef} onChange={(e) => setURef(e.target.value)} className="w-full px-2 py-1 border rounded font-mono bg-white" /></div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div><label>Recovery min%</label><input value={recMin} onChange={(e) => setRecMin(e.target.value)} className="w-full px-2 py-1 border rounded font-mono bg-white" /></div>
                <div><label>Recovery max%</label><input value={recMax} onChange={(e) => setRecMax(e.target.value)} className="w-full px-2 py-1 border rounded font-mono bg-white" /></div>
              </div>
            </div>

            <div className="p-3 rounded-xl border bg-slate-50 space-y-2">
              <div className="font-bold text-sky-900">B4 & B5: Chiziqlilik (X Y juftliklari, TSV/CSV)</div>
              <textarea rows={4} value={calText} onChange={(e) => setCalText(e.target.value)} className="w-full p-2 border rounded font-mono bg-white" />
              <div className="grid grid-cols-2 gap-2">
                <div><label>Min R²</label><input value={minR2} onChange={(e) => setMinR2(e.target.value)} className="w-full px-2 py-1 border rounded font-mono bg-white" /></div>
                <div><label>Bo‘sh namunalar (ixtiyoriy)</label><input value={blankText} onChange={(e) => setBlankText(e.target.value)} className="w-full px-2 py-1 border rounded font-mono bg-white" /></div>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl border bg-slate-50 space-y-1 text-xs">
            <div className="font-bold text-sky-900">B2: Oraliq aniqlik — ANOVA (har qator = bir guruh/kun)</div>
            <textarea rows={2} value={groupsText} onChange={(e) => setGroupsText(e.target.value)} className="w-full p-2 border rounded font-mono bg-white" />
          </div>

          <div className="flex gap-2">
            <button type="button" onClick={calculateAll} className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold hover:bg-sky-700">Hisoblash</button>
            <button type="button" onClick={handleSave} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700">Qoralama saqlash</button>
          </div>

          {results && (
            <div className="space-y-4">
              <div className={`px-4 py-2.5 rounded-xl border font-bold text-sm ${results.conclusion === "MUVOFIQ" ? "bg-emerald-50 border-emerald-300 text-emerald-900" : "bg-rose-50 border-rose-300 text-rose-900"}`}>
                Umumiy xulosa: {results.conclusion}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
                <div className="p-3 rounded-xl border bg-slate-50 space-y-1">
                  <div className="font-sans font-bold text-slate-900">B1: Takrorlanuvchanlik ({results.b1.status})</div>
                  <div>n={results.b1.n}, x̄={fmt(results.b1.mean, 4)}, s={fmt(results.b1.s, 6)}</div>
                  <div>RSD={fmt(results.b1.rsdPct, 4)}%, r={fmt(results.b1.repeatabilityLimit, 6)}</div>
                  {results.b1.chi2 !== null && <div>χ²={fmt(results.b1.chi2, 4)} (chegara {fmt(results.b1.chi2Crit, 4)})</div>}
                </div>
                <div className="p-3 rounded-xl border bg-slate-50 space-y-1">
                  <div className="font-sans font-bold text-slate-900">B3: To‘g‘rilik ({results.b3.status})</div>
                  <div>Bias={fmt(results.b3.bias, 4)}, R={fmt(results.b3.recoveryPct, 2)}%</div>
                  <div>t={fmt(results.b3.tStat, 4)} (t_crit={fmt(results.b3.tCrit, 4)})</div>
                  <div>En={fmt(results.b3.en, 4)} ({results.b3.enPass ? "OK" : "NOK"})</div>
                </div>
                <div className="p-3 rounded-xl border bg-slate-50 space-y-1">
                  <div className="font-sans font-bold text-slate-900">B5/B6: LOD, LOQ, U (Nordtest)</div>
                  {results.b5 && <div>LOD={fmt(results.b5.lod, 5)}, LOQ={fmt(results.b5.loq, 5)}</div>}
                  {results.b6?.ok && <div>u_c={fmt(results.b6.uCPct, 3)}%, U={fmt(results.b6.UPct, 3)}%</div>}
                </div>
              </div>

              {results.b4 && (
                <div className="p-4 rounded-xl border bg-white space-y-2">
                  <div className="text-xs font-bold">
                    B4: Chiziqlilik — slope={fmt(results.b4.slope, 6)}, intercept={fmt(results.b4.intercept, 6)}, R²={fmt(results.b4.r2, 6)}, s_y/x={fmt(results.b4.syx, 6)} ({results.b4.status})
                  </div>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={results.b4.residuals}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="x" />
                        <YAxis />
                        <Tooltip />
                        <Line type="monotone" dataKey="y" stroke="#0284c7" strokeWidth={2} name="y" />
                        <Line type="monotone" dataKey="yHat" stroke="#16a34a" strokeDasharray="4 4" name="y_hat" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Saved records */}
      <section className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-4 py-3 bg-slate-50 border-b font-bold text-sm">Saqlangan metod verifikatsiyalari</div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b text-left">
                <th className="p-3">Raqam / Sana</th>
                <th className="p-3">Standart / Usul</th>
                <th className="p-3">Xulosa</th>
                <th className="p-3">Holat</th>
                <th className="p-3">QR</th>
                <th className="p-3 text-right">Amallar</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {records.map((r) => (
                <tr key={r.id}>
                  <td className="p-3"><div className="font-mono font-bold">{r.number}</div><div className="text-slate-500">{r.date}</div></td>
                  <td className="p-3 font-semibold">{r.methodStandard || r.methodTemplate?.name || "—"}</td>
                  <td className={`p-3 font-bold ${r.conclusion === "MUVOFIQ" ? "text-emerald-700" : "text-rose-700"}`}>{r.conclusion}</td>
                  <td className="p-3 font-bold">{r.status}</td>
                  <td className="p-3"><QrCodeBox token={r.verifyToken} size={46} /></td>
                  <td className="p-3 text-right space-x-1">
                    {canWrite && r.status === "DRAFT" && (
                      <button type="button" onClick={() => doAction(r.id, "submit")} className="px-2 py-1 rounded bg-amber-100 text-amber-900 font-semibold">Yuborish</button>
                    )}
                    {canReview && r.status === "REVIEW" && (
                      <>
                        <button type="button" onClick={() => doAction(r.id, "approve")} className="px-2 py-1 rounded bg-emerald-100 text-emerald-900 font-semibold">Tasdiqlash</button>
                        <button type="button" onClick={() => doAction(r.id, "reject")} className="px-2 py-1 rounded bg-rose-100 text-rose-900 font-semibold">Rad etish</button>
                      </>
                    )}
                    {canWrite && (
                      <button type="button" onClick={() => doAction(r.id, "duplicate")} className="px-2 py-1 rounded bg-sky-100 text-sky-900 font-semibold">Nusxa</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
