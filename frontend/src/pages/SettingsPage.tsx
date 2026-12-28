import { useState } from "react";
import { TABLE_G1_NORMAL, TABLE_G1_RECTANGULAR } from "@shared/index";

export function SettingsPage() {
  const [dist, setDist] = useState<"normal" | "rectangular">(
    () => (localStorage.getItem("slm_coverage_dist") === "rectangular" ? "rectangular" : "normal")
  );
  const [prob, setProb] = useState<string>(
    () => localStorage.getItem("slm_coverage_prob") || "95.45"
  );
  const [saved, setSaved] = useState(false);

  const table = dist === "rectangular" ? TABLE_G1_RECTANGULAR : TABLE_G1_NORMAL;

  const handleDistChange = (next: "normal" | "rectangular") => {
    setDist(next);
    setProb(next === "rectangular" ? "95" : "95.45");
  };

  const handleSave = () => {
    localStorage.setItem("slm_coverage_dist", dist);
    localStorage.setItem("slm_coverage_prob", prob);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="max-w-xl mx-auto px-5 py-6 space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Sozlamalar</h1>
        <p className="text-xs text-slate-500">
          ISO/IEC Guide 98-3 (G.1-jadval va izoh) asosida standart qamrov koeffitsienti k
        </p>
      </div>
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Taqsimot turi (G.1-jadval)
          </label>
          <select
            value={dist}
            onChange={(e) => handleDistChange(e.target.value as "normal" | "rectangular")}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="normal">Normal taqsimot (G.1-jadval)</option>
            <option value="rectangular">To‘g‘ri burchakli taqsimot (G.1 izoh)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Ishonchlilik darajasi p va qamrov koeffitsienti k
          </label>
          <select
            value={prob}
            onChange={(e) => setProb(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
          >
            {table.map((row) => (
              <option key={row.p} value={String(row.p)}>
                {row.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-bold hover:bg-sky-700"
          >
            Saqlash
          </button>
          {saved && <span className="text-xs font-semibold text-emerald-700">✔ Saqlandi</span>}
        </div>
      </div>
    </div>
  );
}
