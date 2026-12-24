import React from "react";
import { VerificationPayload } from "../types/platform";

interface Props {
  value: VerificationPayload;
  onChange: (next: VerificationPayload) => void;
  result: any;
  onCalculate: () => void;
  loading: boolean;
}

const parseNumList = (raw: string) =>
  raw
    .split(/[,\s;]+/)
    .map((s) => Number(s.trim().replace(",", ".")))
    .filter((n) => Number.isFinite(n));

export const VerificationPanel: React.FC<Props> = ({
  value,
  onChange,
  result,
  onCalculate,
  loading,
}) => {
  const { method, instrument } = value;

  const updateMethod = (patch: Partial<VerificationPayload["method"]>) =>
    onChange({ ...value, method: { ...method, ...patch } });

  const updateInstrument = (patch: Partial<VerificationPayload["instrument"]>) =>
    onChange({ ...value, instrument: { ...instrument, ...patch } });

  return (
    <section className="bg-white border border-slate-300 rounded-2xl shadow-sm overflow-hidden">
      <div className="px-5 py-3.5 bg-gradient-to-r from-slate-50 to-sky-50 border-b border-slate-300 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-mono bg-sky-100 text-sky-800 border border-sky-200 px-2 py-0.5 rounded">
            06
          </span>
          <h2 className="font-bold text-sm uppercase tracking-wide text-slate-900">
            Verifikatsiya (Metod va Qurilma)
          </h2>
        </div>
        <button
          type="button"
          onClick={onCalculate}
          disabled={loading}
          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-60"
        >
          {loading ? "Hisoblanmoqda..." : "Verifikatsiyani hisoblash"}
        </button>
      </div>

      <div className="p-5 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Metod */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3">
            <h3 className="font-bold text-xs uppercase text-sky-800">
              A. Metod verifikatsiyasi (Bias, RSD, En, LOD/LOQ)
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Metod nomi</label>
                <input
                  className="w-full px-2.5 py-1.5 border rounded-lg text-sm bg-white"
                  value={method.methodName}
                  onChange={(e) => updateMethod({ methodName: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Standart / HД</label>
                <input
                  className="w-full px-2.5 py-1.5 border rounded-lg text-sm bg-white"
                  value={method.standardRef}
                  onChange={(e) => updateMethod({ standardRef: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Etalon qiymat (CRM)</label>
                <input
                  type="number"
                  step="any"
                  className="w-full px-2.5 py-1.5 border rounded-lg text-sm bg-white"
                  value={method.referenceValue}
                  onChange={(e) => updateMethod({ referenceValue: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Etalon U (k=2)</label>
                <input
                  type="number"
                  step="any"
                  className="w-full px-2.5 py-1.5 border rounded-lg text-sm bg-white"
                  value={method.referenceUncertainty}
                  onChange={(e) => updateMethod({ referenceUncertainty: Number(e.target.value) })}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Takroriy o‘lchashlar (vergul bilan)
              </label>
              <input
                className="w-full px-2.5 py-1.5 border rounded-lg text-sm bg-white font-mono"
                defaultValue={method.replicateMeasurements.join(", ")}
                onBlur={(e) => updateMethod({ replicateMeasurements: parseNumList(e.target.value) })}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Max |Bias|</label>
                <input
                  type="number"
                  step="any"
                  className="w-full px-2 py-1.5 border rounded-lg text-sm bg-white"
                  value={method.maxAllowedBias}
                  onChange={(e) => updateMethod({ maxAllowedBias: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Max RSD (%)</label>
                <input
                  type="number"
                  step="any"
                  className="w-full px-2 py-1.5 border rounded-lg text-sm bg-white"
                  value={method.maxAllowedRsdPct}
                  onChange={(e) => updateMethod({ maxAllowedRsdPct: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Max En</label>
                <input
                  type="number"
                  step="any"
                  className="w-full px-2 py-1.5 border rounded-lg text-sm bg-white"
                  value={method.maxAllowedEn}
                  onChange={(e) => updateMethod({ maxAllowedEn: Number(e.target.value) })}
                />
              </div>
            </div>
          </div>

          {/* Qurilma */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3">
            <h3 className="font-bold text-xs uppercase text-sky-800">
              B. Qurilma verifikatsiyasi (Xatolik, U95, TUR, En)
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Qurilma nomi</label>
                <input
                  className="w-full px-2.5 py-1.5 border rounded-lg text-sm bg-white"
                  value={instrument.instrumentName}
                  onChange={(e) => updateInstrument({ instrumentName: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Zavod №</label>
                <input
                  className="w-full px-2.5 py-1.5 border rounded-lg text-sm bg-white"
                  value={instrument.serialNumber}
                  onChange={(e) => updateInstrument({ serialNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Etalon qiymat</label>
                <input
                  type="number"
                  step="any"
                  className="w-full px-2.5 py-1.5 border rounded-lg text-sm bg-white"
                  value={instrument.referenceValue}
                  onChange={(e) => updateInstrument({ referenceValue: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Etalon U (k=2)</label>
                <input
                  type="number"
                  step="any"
                  className="w-full px-2.5 py-1.5 border rounded-lg text-sm bg-white"
                  value={instrument.referenceExpandedU}
                  onChange={(e) => updateInstrument({ referenceExpandedU: Number(e.target.value) })}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Qurilma ko‘rsatkichlari (vergul bilan)
              </label>
              <input
                className="w-full px-2.5 py-1.5 border rounded-lg text-sm bg-white font-mono"
                defaultValue={instrument.indicatedMeasurements.join(", ")}
                onBlur={(e) => updateInstrument({ indicatedMeasurements: parseNumList(e.target.value) })}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Diskretlik (d)</label>
                <input
                  type="number"
                  step="any"
                  className="w-full px-2 py-1.5 border rounded-lg text-sm bg-white"
                  value={instrument.resolution}
                  onChange={(e) => updateInstrument({ resolution: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">MPE (±)</label>
                <input
                  type="number"
                  step="any"
                  className="w-full px-2 py-1.5 border rounded-lg text-sm bg-white"
                  value={instrument.maxPermissibleError}
                  onChange={(e) => updateInstrument({ maxPermissibleError: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Min TUR</label>
                <input
                  type="number"
                  step="any"
                  className="w-full px-2 py-1.5 border rounded-lg text-sm bg-white"
                  value={instrument.requiredTurMin}
                  onChange={(e) => updateInstrument({ requiredTurMin: Number(e.target.value) })}
                />
              </div>
            </div>
          </div>
        </div>

        {result && (
          <div className="space-y-3">
            <div
              className={`px-4 py-3 rounded-xl border font-bold flex items-center justify-between ${
                result.overall.passed
                  ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                  : "bg-rose-50 border-rose-300 text-rose-900"
              }`}
            >
              <span>Umumiy verifikatsiya xulosasi</span>
              <span className="px-3 py-1 rounded-full text-xs bg-white/80">
                {result.overall.status}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50">
                <div className="font-bold text-slate-800 mb-1.5">
                  Metod: {result.method.status}
                </div>
                <div>O‘rtacha: <span className="font-mono">{result.method.mean.toFixed(4)}</span></div>
                <div>Bias: <span className="font-mono">{result.method.bias.toFixed(4)}</span> (Recovery: {result.method.recoveryPct.toFixed(2)}%)</div>
                <div>RSD: <span className="font-mono">{result.method.rsdPct.toFixed(2)}%</span> | En: <span className="font-mono">{result.method.en.toFixed(2)}</span></div>
                {result.method.lod !== null && (
                  <div>LOD / LOQ: <span className="font-mono">{result.method.lod.toFixed(4)} / {result.method.loq?.toFixed(4)}</span></div>
                )}
              </div>

              <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50">
                <div className="font-bold text-slate-800 mb-1.5">
                  Qurilma: {result.instrument.status}
                </div>
                <div>O‘rtacha: <span className="font-mono">{result.instrument.mean.toFixed(4)}</span> | Xatolik: <span className="font-mono">{result.instrument.error.toFixed(4)}</span></div>
                <div>U95: <span className="font-mono">{result.instrument.u95.toFixed(4)}</span> (k={result.instrument.k.toFixed(2)})</div>
                <div>TUR: <span className="font-mono">{Number.isFinite(result.instrument.tur) ? result.instrument.tur.toFixed(2) : "∞"}</span> | En: <span className="font-mono">{result.instrument.en.toFixed(2)}</span></div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
