import React, { useEffect, useState } from "react";
import { calcControlChart, fmt, parseNum } from "@shared/index";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "../context/AuthContext";
import {
  addControlPointApi,
  createControlSeriesApi,
  listControlSeriesApi,
  listEquipmentApi,
} from "../services/api";

export function ControlChartsPage() {
  const { user } = useAuth();
  const canWrite = user?.role !== "VIEWER";

  const [equipment, setEquipment] = useState<any[]>([]);
  const [seriesList, setSeriesList] = useState<any[]>([]);
  const [newSeries, setNewSeries] = useState({ equipmentId: "", name: "", unit: "" });
  const [pointInputs, setPointInputs] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const load = async () => {
    const [eq, s] = await Promise.all([listEquipmentApi(), listControlSeriesApi()]);
    setEquipment(eq);
    if (!newSeries.equipmentId && eq.length) {
      setNewSeries((prev) => ({ ...prev, equipmentId: eq[0].id }));
    }
    setSeriesList(s);
  };

  useEffect(() => {
    load().catch((e: any) => setError(e?.message || "Yuklashda xato"));
  }, []);

  const handleCreateSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await createControlSeriesApi(newSeries);
      setNewSeries({ ...newSeries, name: "", unit: "" });
      await load();
    } catch (err: any) {
      setError(err?.message || "Xato");
    }
  };

  const handleAddPoint = async (seriesId: string) => {
    const val = parseNum(pointInputs[seriesId]);
    if (!Number.isFinite(val)) return;
    try {
      await addControlPointApi(seriesId, { value: val });
      setPointInputs((prev) => ({ ...prev, [seriesId]: "" }));
      load();
    } catch (err: any) {
      setError(err?.message || "Nuqta qo‘shishda xato");
    }
  };

  return (
    <div className="max-w-[1300px] mx-auto px-5 py-6 space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Nazorat kartalari</h1>
        <p className="text-xs text-slate-500">
          O‘rtacha ±2s (ogohlantirish) va ±3s (harakat chegarasi), Nelson qoidalari bilan nazorat
        </p>
      </div>
      {error && <div className="px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">{error}</div>}

      {canWrite && (
        <form onSubmit={handleCreateSeries} className="bg-white border border-slate-300 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
          <select value={newSeries.equipmentId} onChange={(e) => setNewSeries({ ...newSeries, equipmentId: e.target.value })} aria-label="Uskuna" className="px-3 py-1.5 border rounded-lg text-sm">
            {equipment.map((eq) => <option key={eq.id} value={eq.id}>{eq.name}</option>)}
          </select>
          <input required placeholder="Seriya nomi" value={newSeries.name} onChange={(e) => setNewSeries({ ...newSeries, name: e.target.value })} className="px-3 py-1.5 border rounded-lg text-sm" />
          <input placeholder="Birlik" value={newSeries.unit} onChange={(e) => setNewSeries({ ...newSeries, unit: e.target.value })} className="px-3 py-1.5 border rounded-lg text-sm" />
          <button type="submit" className="px-4 py-1.5 rounded-lg bg-sky-600 text-white text-sm font-bold">+ Yangi seriya</button>
        </form>
      )}

      {seriesList.length === 0 ? (
        <div className="bg-white border rounded-2xl p-6 text-center text-sm text-slate-500">
          Hali nazorat kartasi seriyasi yaratilmagan.
        </div>
      ) : (
        seriesList.map((s) => {
          const vals = s.points.map((p: any) => p.value);
          const chart = vals.length >= 2 ? calcControlChart(vals, { center: s.centerValue ?? undefined, sd: s.sdValue ?? undefined, baselineCount: s.baselineCount }) : null;
          const chartData = s.points.map((p: any, i: number) => ({
            idx: i + 1,
            date: p.date,
            value: p.value,
          }));
          return (
            <section key={s.id} className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="font-bold text-slate-900">{s.name} — {s.equipment?.name}</h2>
                  {chart && (
                    <div className="text-xs font-mono text-slate-500">
                      CL={fmt(chart.center, 4)}, s={fmt(chart.sd, 4)}, ±2s=[{fmt(chart.lcl2, 3)}; {fmt(chart.ucl2, 3)}], ±3s=[{fmt(chart.lcl3, 3)}; {fmt(chart.ucl3, 3)}]
                    </div>
                  )}
                </div>
                {canWrite && (
                  <div className="flex gap-2">
                    <input
                      placeholder="Qiymat"
                      value={pointInputs[s.id] || ""}
                      onChange={(e) => setPointInputs({ ...pointInputs, [s.id]: e.target.value })}
                      className="w-28 px-2 py-1 border rounded text-sm font-mono"
                    />
                    <button type="button" onClick={() => handleAddPoint(s.id)} className="px-3 py-1 rounded bg-emerald-600 text-white text-xs font-bold">
                      + Nuqta
                    </button>
                  </div>
                )}
              </div>

              {chart && chart.violations.length > 0 && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                  Qoida buzilishi: {chart.violations.map((v) => v.message).join("; ")}
                </div>
              )}

              {chartData.length > 0 && (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="idx" />
                      <YAxis domain={["auto", "auto"]} />
                      <Tooltip />
                      {chart && (
                        <>
                          <ReferenceLine ifOverflow="extendDomain" y={chart.center} stroke="#0f172a" strokeDasharray="2 2" />
                          <ReferenceLine ifOverflow="extendDomain" y={chart.ucl2} stroke="#d97706" strokeDasharray="4 4" />
                          <ReferenceLine ifOverflow="extendDomain" y={chart.lcl2} stroke="#d97706" strokeDasharray="4 4" />
                          <ReferenceLine ifOverflow="extendDomain" y={chart.ucl3} stroke="#dc2626" />
                          <ReferenceLine ifOverflow="extendDomain" y={chart.lcl3} stroke="#dc2626" />
                        </>
                      )}
                      <Line type="linear" isAnimationActive={false} dataKey="value" stroke="#0284c7" strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
