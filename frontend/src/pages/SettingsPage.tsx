import { useState } from "react";

export function SettingsPage() {
  const [calcMode, setCalcMode] = useState(localStorage.getItem("slm_calc_mode") || "gum");
  const [prob, setProb] = useState(localStorage.getItem("slm_coverage_prob") || "95.45");
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    localStorage.setItem("slm_calc_mode", calcMode);
    localStorage.setItem("slm_coverage_prob", prob);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="max-w-xl mx-auto px-5 py-6 space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Sozlamalar</h1>
        <p className="text-xs text-slate-500">GUM hisoblash rejimi va interfeys parametrlari</p>
      </div>
      <div className="bg-white border border-slate-300 rounded-2xl p-5 space-y-4 shadow-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Standart hisoblash rejimi
          </label>
          <select value={calcMode} onChange={(e) => setCalcMode(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm">
            <option value="gum">GUM (to‘g‘rilangan Student-t, tavsiya etiladi)</option>
            <option value="legacy">Legacy (eski HTML kalkulyator bilan bir xil)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Qamrov ehtimolligi (GUM rejimida)
          </label>
          <select value={prob} onChange={(e) => setProb(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm">
            <option value="95.45">95.45% (k ≈ 2.00)</option>
            <option value="95">95% (k ≈ 1.96)</option>
          </select>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" onClick={handleSave} className="px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-bold hover:bg-sky-700">
            Saqlash
          </button>
          {saved && <span className="text-xs font-semibold text-emerald-700">✔ Saqlandi</span>}
        </div>
      </div>
    </div>
  );
}
