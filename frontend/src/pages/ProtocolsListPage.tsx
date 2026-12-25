import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FORMULA_PRESETS, fmt } from "@shared/index";
import { useAuth } from "../context/AuthContext";
import {
  createProtocolApi,
  deleteProtocolApi,
  duplicateProtocolApi,
  listProtocolsApi,
} from "../services/api";
import type { ProtocolStatus, ProtocolSummary } from "../types/platform";

const STATUS_STYLE: Record<ProtocolStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-300",
  REVIEW: "bg-amber-100 text-amber-800 border-amber-300",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-300",
  ARCHIVED: "bg-slate-200 text-slate-600 border-slate-400",
  CANCELLED: "bg-rose-100 text-rose-700 border-rose-300",
};

export function ProtocolsListPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<ProtocolSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [mineOnly, setMineOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const canCreate = user?.role === "ADMIN" || user?.role === "ENGINEER";

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listProtocolsApi({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
        mine: mineOnly,
      });
      setItems(data);
    } catch (err: any) {
      setError(err?.message || "Yuklashda xato");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter, mineOnly]);

  const handleCreate = async () => {
    try {
      const p = FORMULA_PRESETS[0];
      const created = await createProtocolApi({
        date: new Date().toISOString().slice(0, 10),
        product: "Yangi mahsulot",
        normStd: p.normStd,
        methodStd: p.methodStd,
        resultSymbol: p.resultSymbol,
        resultUnit: p.resultUnit,
        formula: p.formula,
        variables: p.variables,
        meta: p.meta,
        equipment: p.equipment,
        rows: p.rows,
        correlations: p.correlations,
        executors: user ? [{ cat: user.category, name: user.fullName }] : [],
        normMin: p.normMin,
        normMax: p.normMax,
        precisionMode: "auto",
      });
      navigate(`/protocols/${created.id}`);
    } catch (err: any) {
      setError(err?.message || "Yaratishda xato");
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      const copy = await duplicateProtocolApi(id);
      navigate(`/protocols/${copy.id}`);
    } catch (err: any) {
      setError(err?.message || "Nusxalashda xato");
    }
  };

  const handleDelete = async (id: string, code: string) => {
    if (!window.confirm(`${code} bayonnomasini o‘chirishni tasdiqlaysizmi?`)) return;
    try {
      await deleteProtocolApi(id);
      load();
    } catch (err: any) {
      setError(err?.message || "O‘chirishda xato");
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto px-5 py-6 space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Bayonnomalar</h1>
          <p className="text-xs text-slate-500">
            Barcha noaniqlik bayonnomalarini qidirish, filtrlash, nusxalash va ochish
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={handleCreate}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold"
          >
            + Yangi bayonnoma
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-300 rounded-2xl p-4 flex flex-wrap gap-3 items-center">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && load()}
          placeholder="Kod, mahsulot, standart yoki formula bo‘yicha qidirish..."
          className="flex-1 min-w-[240px] px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
        >
          <option value="">Barcha holatlar</option>
          <option value="DRAFT">DRAFT</option>
          <option value="REVIEW">REVIEW</option>
          <option value="APPROVED">APPROVED</option>
          <option value="ARCHIVED">ARCHIVED</option>
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={mineOnly}
            onChange={(e) => setMineOnly(e.target.checked)}
          />
          Faqat meniki
        </label>
        <button
          type="button"
          onClick={load}
          className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-300 text-sm font-semibold hover:bg-slate-200"
        >
          Qidirish
        </button>
      </div>

      {error && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-300 text-left text-xs uppercase text-slate-600">
                <th className="p-3">Kod / Sana</th>
                <th className="p-3">Mahsulot</th>
                <th className="p-3">Model</th>
                <th className="p-3">Natija</th>
                <th className="p-3">Holat</th>
                <th className="p-3">Muallif</th>
                <th className="p-3 text-right">Amallar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-slate-500">
                    Yuklanmoqda...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-slate-500">
                    Bayonnoma topilmadi.
                  </td>
                </tr>
              ) : (
                items.map((p) => (
                  <tr key={p.id} className="hover:bg-sky-50/50">
                    <td className="p-3">
                      <Link
                        to={`/protocols/${p.id}`}
                        className="font-mono font-bold text-sky-700 hover:underline"
                      >
                        {p.code}
                      </Link>
                      <div className="text-xs text-slate-500">{p.date}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-semibold text-slate-900">
                        {p.product || "—"}
                      </div>
                      <div className="text-xs text-slate-500">{p.normStd}</div>
                    </td>
                    <td className="p-3 font-mono text-xs text-slate-700">
                      {p.resultSymbol} = {p.formula}
                    </td>
                    <td className="p-3 font-mono text-xs">
                      {p.lastResult ? (
                        <div>
                          <div className="font-bold text-slate-900">
                            {fmt(p.lastResult.y, p.lastResult.decimals)} ±{" "}
                            {fmt(p.lastResult.U, p.lastResult.decimals)} {p.resultUnit}
                          </div>
                          <span
                            className={`text-[10px] font-bold ${
                              p.lastResult.decision.compliant
                                ? "text-emerald-700"
                                : "text-rose-700"
                            }`}
                          >
                            {p.lastResult.decision.status}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                          STATUS_STYLE[p.status]
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="p-3 text-xs text-slate-600">
                      {p.createdBy?.fullName || "—"}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                      <Link
                        to={`/protocols/${p.id}`}
                        className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-800 text-xs font-semibold hover:bg-sky-200"
                      >
                        Ochish
                      </Link>
                      {canCreate && (
                        <button
                          type="button"
                          onClick={() => handleDuplicate(p.id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-semibold hover:bg-emerald-200"
                        >
                          Nusxa
                        </button>
                      )}
                      {(user?.role === "ADMIN" ||
                        (p.createdBy?.id === user?.id && p.status === "DRAFT")) && (
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id, p.code)}
                          className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 text-xs font-semibold hover:bg-rose-200"
                        >
                          O‘chirish
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
