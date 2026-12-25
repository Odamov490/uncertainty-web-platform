import { useEffect, useState } from "react";
import {
  DecisionRuleType,
  calcComparison,
  calcEquipmentMultipoint,
  fmt,
  parseNum,
} from "@shared/index";
import { QrCodeBox } from "../components/QrCodeBox";
import { useAuth } from "../context/AuthContext";
import {
  createEqVerificationApi,
  eqVerificationActionApi,
  listEqVerificationsApi,
  listEquipmentApi,
} from "../services/api";

const parseNumList = (raw: string) =>
  raw
    .split(/[\t,;\s]+/)
    .map((s) => parseNum(s))
    .filter(Number.isFinite);

export function EquipmentVerificationsPage() {
  const { user } = useAuth();
  const canWrite = user?.role !== "VIEWER";
  const canReview = user?.role === "ADMIN" || user?.role === "METROLOGIST" || user?.role === "REVIEWER";

  const [equipmentList, setEquipmentList] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [selectedEquipmentId, setSelectedEquipmentId] = useState("");
  const [type, setType] = useState<"MULTIPOINT" | "COMPARISON">("MULTIPOINT");
  const [rule, setRule] = useState<DecisionRuleType>("GUARD_BAND");
  const [points, setPoints] = useState([
    { nominal: "100", readings: "99.96, 100.01, 99.98", referenceU: "0.03", referenceK: "2", resolution: "0.01", mpe: "0.08", mpeMode: "abs" as "abs" | "pct" },
  ]);
  const [comp, setComp] = useState({ xLab: "10.30", xRef: "10.00", uLab: "0.10", uRef: "0.05", sigmaPt: "0.15" });
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const load = async () => {
    const [eq, recs] = await Promise.all([listEquipmentApi(), listEqVerificationsApi()]);
    setEquipmentList(eq);
    if (!selectedEquipmentId && eq.length) setSelectedEquipmentId(eq[0].id);
    setRecords(recs);
  };

  useEffect(() => {
    load().catch((e: any) => setError(e?.message || "Yuklashda xato"));
  }, []);

  const calculateNow = () => {
    setError("");
    try {
      if (type === "MULTIPOINT") {
        const res = calcEquipmentMultipoint(
          points.map((p) => ({
            nominal: parseNum(p.nominal),
            readings: parseNumList(p.readings),
            referenceU: parseNum(p.referenceU) || 0,
            referenceK: parseNum(p.referenceK) || 2,
            resolution: parseNum(p.resolution) || 0,
            mpe: parseNum(p.mpe) || 0,
            mpeMode: p.mpeMode,
          })),
          rule
        );
        setResult(res);
        return res;
      } else {
        const res = calcComparison({
          xLab: parseNum(comp.xLab),
          xRef: parseNum(comp.xRef),
          uLab: comp.uLab.trim() ? parseNum(comp.uLab) : undefined,
          uRef: comp.uRef.trim() ? parseNum(comp.uRef) : undefined,
          sigmaPt: comp.sigmaPt.trim() ? parseNum(comp.sigmaPt) : undefined,
        });
        setResult(res);
        return res;
      }
    } catch (err: any) {
      setError(err?.message || "Hisoblash xatosi");
      return null;
    }
  };

  const handleSave = async () => {
    if (!selectedEquipmentId) return setError("Uskunani tanlang");
    const calc: any = calculateNow();
    if (!calc) return;
    const conclusion =
      type === "MULTIPOINT"
        ? calc.conclusion
        : calc.enStatus === "QONIQARSIZ" || calc.zStatus === "QONIQARSIZ"
          ? "YAROQSIZ"
          : "YAROQLI";
    try {
      await createEqVerificationApi({
        equipmentId: selectedEquipmentId,
        type,
        criteria: type === "MULTIPOINT" ? { rule } : { sigmaPt: comp.sigmaPt },
        data: type === "MULTIPOINT" ? { points } : { comp },
        result: calc,
        conclusion,
      });
      setMsg("Qurilma verifikatsiyasi saqlandi!");
      load();
    } catch (err: any) {
      setError(err?.message || "Saqlashda xato");
    }
  };

  const doAction = async (id: string, action: "submit" | "approve" | "reject" | "duplicate") => {
    try {
      await eqVerificationActionApi(id, action);
      setMsg(`Amal bajarildi: ${action}`);
      load();
    } catch (err: any) {
      setError(err?.message || "Amalda xato");
    }
  };

  return (
    <div className="max-w-[1350px] mx-auto px-5 py-6 space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Qurilma verifikatsiyasi (A1 / A3)</h1>
        <p className="text-xs text-slate-500">
          Ko‘p nuqtali tekshiruv (oddiy, himoya polosasi, ILAC-G8) hamda qiyosiy taqqoslash (En / z)
        </p>
      </div>

      {error && <div className="px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">{error}</div>}
      {msg && <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{msg}</div>}

      {canWrite && (
        <section className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Uskuna</label>
              <select value={selectedEquipmentId} onChange={(e) => setSelectedEquipmentId(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm">
                {equipmentList.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.name} ({eq.serialNumber || eq.code || eq.param}) [{eq.status}]
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tekshiruv turi</label>
              <select value={type} onChange={(e) => { setType(e.target.value as any); setResult(null); }} className="w-full px-3 py-1.5 border rounded-lg text-sm">
                <option value="MULTIPOINT">A1: Ko‘p nuqtali tekshiruv</option>
                <option value="COMPARISON">A3: Taqqoslash (En / z)</option>
              </select>
            </div>
            {type === "MULTIPOINT" && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Qaror qoidasi</label>
                <select value={rule} onChange={(e) => setRule(e.target.value as DecisionRuleType)} className="w-full px-3 py-1.5 border rounded-lg text-sm">
                  <option value="GUARD_BAND">Himoya polosasi (|E| + U ≤ MPE)</option>
                  <option value="SIMPLE">Oddiy qabul (|E| ≤ MPE)</option>
                  <option value="ILAC_G8">ILAC-G8 (P ≥ 95%)</option>
                </select>
              </div>
            )}
          </div>

          {type === "MULTIPOINT" ? (
            <div className="space-y-2 overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b">
                    <th className="p-2">Nominal</th>
                    <th className="p-2">Ko‘rsatkichlar (vergul/TSV)</th>
                    <th className="p-2">U etalon</th>
                    <th className="p-2">k</th>
                    <th className="p-2">Rezolyutsiya</th>
                    <th className="p-2">MPE</th>
                    <th className="p-2">Turi</th>
                    <th className="p-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {points.map((pt, i) => (
                    <tr key={i} className="border-b">
                      <td className="p-1"><input value={pt.nominal} onChange={(e) => { const n = [...points]; n[i].nominal = e.target.value; setPoints(n); }} className="w-20 px-2 py-1 border rounded font-mono" /></td>
                      <td className="p-1"><input value={pt.readings} onChange={(e) => { const n = [...points]; n[i].readings = e.target.value; setPoints(n); }} className="w-full min-w-[200px] px-2 py-1 border rounded font-mono" /></td>
                      <td className="p-1"><input value={pt.referenceU} onChange={(e) => { const n = [...points]; n[i].referenceU = e.target.value; setPoints(n); }} className="w-20 px-2 py-1 border rounded font-mono" /></td>
                      <td className="p-1"><input value={pt.referenceK} onChange={(e) => { const n = [...points]; n[i].referenceK = e.target.value; setPoints(n); }} className="w-14 px-2 py-1 border rounded font-mono" /></td>
                      <td className="p-1"><input value={pt.resolution} onChange={(e) => { const n = [...points]; n[i].resolution = e.target.value; setPoints(n); }} className="w-20 px-2 py-1 border rounded font-mono" /></td>
                      <td className="p-1"><input value={pt.mpe} onChange={(e) => { const n = [...points]; n[i].mpe = e.target.value; setPoints(n); }} className="w-20 px-2 py-1 border rounded font-mono" /></td>
                      <td className="p-1">
                        <select value={pt.mpeMode} onChange={(e) => { const n = [...points]; n[i].mpeMode = e.target.value as any; setPoints(n); }} className="px-1.5 py-1 border rounded">
                          <option value="abs">abs</option>
                          <option value="pct">%</option>
                        </select>
                      </td>
                      <td className="p-1">
                        {points.length > 1 && (
                          <button type="button" onClick={() => setPoints(points.filter((_, j) => j !== i))} className="px-2 py-1 rounded bg-rose-100 text-rose-800 font-bold">−</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button type="button" onClick={() => setPoints([...points, { nominal: "", readings: "", referenceU: "0", referenceK: "2", resolution: "0", mpe: "0", mpeMode: "abs" }])} className="px-3 py-1 rounded border text-xs font-semibold">
                + Nuqta qo‘shish
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div><label className="block text-xs font-semibold mb-1">x_lab</label><input value={comp.xLab} onChange={(e) => setComp({ ...comp, xLab: e.target.value })} className="w-full px-2 py-1.5 border rounded font-mono text-sm" /></div>
              <div><label className="block text-xs font-semibold mb-1">x_ref / X_pt</label><input value={comp.xRef} onChange={(e) => setComp({ ...comp, xRef: e.target.value })} className="w-full px-2 py-1.5 border rounded font-mono text-sm" /></div>
              <div><label className="block text-xs font-semibold mb-1">U_lab</label><input value={comp.uLab} onChange={(e) => setComp({ ...comp, uLab: e.target.value })} className="w-full px-2 py-1.5 border rounded font-mono text-sm" /></div>
              <div><label className="block text-xs font-semibold mb-1">U_ref</label><input value={comp.uRef} onChange={(e) => setComp({ ...comp, uRef: e.target.value })} className="w-full px-2 py-1.5 border rounded font-mono text-sm" /></div>
              <div><label className="block text-xs font-semibold mb-1">sigma_pt</label><input value={comp.sigmaPt} onChange={(e) => setComp({ ...comp, sigmaPt: e.target.value })} className="w-full px-2 py-1.5 border rounded font-mono text-sm" /></div>
            </div>
          )}

          <div className="flex gap-2">
            <button type="button" onClick={calculateNow} className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold hover:bg-sky-700">
              Hisoblash
            </button>
            <button type="button" onClick={handleSave} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700">
              Qoralama saqlash
            </button>
          </div>

          {result && type === "MULTIPOINT" && (
            <div className="p-4 rounded-xl bg-slate-50 border space-y-2">
              <div className="font-extrabold text-sm">
                Xulosa: <span className={result.conclusion === "YAROQLI" ? "text-emerald-700" : "text-rose-700"}>{result.conclusion}</span> ({result.passedCount}/{result.totalCount})
              </div>
              <table className="w-full text-xs border">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="p-1.5 border">Nominal</th>
                    <th className="p-1.5 border">O‘rtacha</th>
                    <th className="p-1.5 border">E</th>
                    <th className="p-1.5 border">U</th>
                    <th className="p-1.5 border">MPE</th>
                    <th className="p-1.5 border">Holat</th>
                  </tr>
                </thead>
                <tbody>
                  {result.points.map((pt: any, i: number) => (
                    <tr key={i} className="text-center font-mono">
                      <td className="p-1.5 border">{fmt(pt.nominal, 3)}</td>
                      <td className="p-1.5 border">{fmt(pt.mean, 4)}</td>
                      <td className="p-1.5 border">{fmt(pt.error, 4)}</td>
                      <td className="p-1.5 border">{fmt(pt.U, 4)}</td>
                      <td className="p-1.5 border">{fmt(pt.mpeAbs, 4)}</td>
                      <td className={`p-1.5 border font-bold ${pt.compliant ? "text-emerald-700" : "text-rose-700"}`}>{pt.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {result && type === "COMPARISON" && (
            <div className="p-4 rounded-xl bg-slate-50 border text-sm font-mono space-y-1">
              {result.en !== null && <div>En = <strong>{fmt(result.en, 4)}</strong> → {result.enStatus}</div>}
              {result.z !== null && <div>z = <strong>{fmt(result.z, 4)}</strong> → {result.zStatus}</div>}
            </div>
          )}
        </section>
      )}

      {/* Saved Records */}
      <section className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-4 py-3 bg-slate-50 border-b font-bold text-sm">Saqlangan qurilma verifikatsiyalari</div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b text-left">
                <th className="p-3">Raqam / Sana</th>
                <th className="p-3">Uskuna</th>
                <th className="p-3">Turi</th>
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
                  <td className="p-3 font-semibold">{r.equipment?.name}</td>
                  <td className="p-3 font-mono">{r.type}</td>
                  <td className={`p-3 font-bold ${r.conclusion === "YAROQLI" ? "text-emerald-700" : "text-rose-700"}`}>{r.conclusion}</td>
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
