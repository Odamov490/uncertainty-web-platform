import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge, canWriteRole } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import {
  createProtocolApi,
  createTemplateApi,
  deleteTemplateApi,
  listTemplatesApi,
} from "../services/api";
import type { FormulaTemplateItem } from "../types/platform";

export function TemplatesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const canEdit = canWriteRole(user?.role);

  const [items, setItems] = useState<FormulaTemplateItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    key: "",
    name: "",
    description: "",
    normStd: "",
    methodStd: "",
    resultSymbol: "X",
    resultUnit: "",
    formula: "",
    variablesText: "x, y",
    normMin: "",
    normMax: "",
  });
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setItems(await listTemplatesApi());
    } catch (err: any) {
      setError(err?.message || "Yuklashda xato");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const variables = form.variablesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      await createTemplateApi({
        key: form.key,
        name: form.name,
        description: form.description,
        normStd: form.normStd,
        methodStd: form.methodStd,
        resultSymbol: form.resultSymbol,
        resultUnit: form.resultUnit,
        formula: form.formula,
        variables,
        normMin: form.normMin,
        normMax: form.normMax,
        defaultMeta: Object.fromEntries(
          variables.map((v) => [v, { unit: "", U: "0", k: "2", mode: "abs" as const }])
        ),
        defaultEquipment: [],
        defaultRows: [Object.fromEntries(variables.map((v) => [v, ""]))],
        defaultCorrelations: [],
      });
      setShowForm(false);
      setForm({
        key: "",
        name: "",
        description: "",
        normStd: "",
        methodStd: "",
        resultSymbol: "X",
        resultUnit: "",
        formula: "",
        variablesText: "x, y",
        normMin: "",
        normMax: "",
      });
      load();
    } catch (err: any) {
      setError(err?.message || "Saqlashda xato");
    }
  };

  const useTemplate = async (t: FormulaTemplateItem) => {
    try {
      const created = await createProtocolApi({
        date: new Date().toLocaleDateString("sv-SE"),
        product: "",
        normStd: t.normStd,
        methodStd: t.methodStd,
        resultSymbol: t.resultSymbol,
        resultUnit: t.resultUnit,
        formula: t.formula,
        variables: t.variables,
        meta: t.defaultMeta,
        equipment: [],
        rows: Array.from({ length: 3 }, () => Object.fromEntries(t.variables.map((v) => [v, ""]))),
        correlations: t.defaultCorrelations,
        executors: user ? [{ cat: user.category, name: user.fullName }] : [],
        normMin: t.normMin,
        normMax: t.normMax,
        precisionMode: "auto",
      });
      navigate(`/protocols/${created.id}`);
    } catch (err: any) {
      setError(err?.message || "Bayonnoma yaratishda xato");
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Shablonni o‘chirishni tasdiqlaysizmi?")) return;
    try {
      await deleteTemplateApi(id);
      load();
    } catch (err: any) {
      setError(err?.message || "O‘chirishda xato");
    }
  };

  return (
    <div className="max-w-[1300px] mx-auto px-5 py-6 space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Formula shablonlari</h1>
          <p className="text-xs text-slate-500">
            Tizim namunalari va laboratoriyangizning o‘z shablonlari
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-bold hover:bg-sky-700"
          >
            {showForm ? "Yopish" : "+ Yangi shablon"}
          </button>
        )}
      </div>

      {error && (
        <div className="px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreateTemplate}
          className="bg-white border border-slate-300 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-3"
        >
          <input
            required
            placeholder="Kalit (masalan: stress_01)"
            value={form.key}
            onChange={(e) => setForm({ ...form, key: e.target.value })}
            className="px-3 py-1.5 border rounded-lg text-sm font-mono"
          />
          <input
            required
            placeholder="Shablon nomi"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="px-3 py-1.5 border rounded-lg text-sm md:col-span-2"
          />
          <input
            placeholder="Tavsif"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="px-3 py-1.5 border rounded-lg text-sm md:col-span-3"
          />
          <input
            required
            placeholder="Formula (masalan: m/V)"
            value={form.formula}
            onChange={(e) => setForm({ ...form, formula: e.target.value })}
            className="px-3 py-1.5 border rounded-lg text-sm font-mono"
          />
          <input
            required
            placeholder="O‘zgaruvchilar (m, V)"
            value={form.variablesText}
            onChange={(e) => setForm({ ...form, variablesText: e.target.value })}
            className="px-3 py-1.5 border rounded-lg text-sm font-mono"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              placeholder="Belgisi"
              value={form.resultSymbol}
              onChange={(e) => setForm({ ...form, resultSymbol: e.target.value })}
              className="px-3 py-1.5 border rounded-lg text-sm font-mono"
            />
            <input
              placeholder="Birligi"
              value={form.resultUnit}
              onChange={(e) => setForm({ ...form, resultUnit: e.target.value })}
              className="px-3 py-1.5 border rounded-lg text-sm"
            />
          </div>
          <input
            placeholder="Norma standarti"
            value={form.normStd}
            onChange={(e) => setForm({ ...form, normStd: e.target.value })}
            className="px-3 py-1.5 border rounded-lg text-sm"
          />
          <input
            placeholder="Sinov uslubi"
            value={form.methodStd}
            onChange={(e) => setForm({ ...form, methodStd: e.target.value })}
            className="px-3 py-1.5 border rounded-lg text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="Norma dan"
              value={form.normMin}
              onChange={(e) => setForm({ ...form, normMin: e.target.value })}
              className="px-3 py-1.5 border rounded-lg text-sm font-mono"
            />
            <input
              placeholder="Norma gacha"
              value={form.normMax}
              onChange={(e) => setForm({ ...form, normMax: e.target.value })}
              className="px-3 py-1.5 border rounded-lg text-sm font-mono"
            />
          </div>
          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700"
            >
              Saqlash
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((t) => (
          <div
            key={t.id}
            className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-bold text-slate-900">{t.name}</h2>
                  <p className="text-xs text-slate-500">{t.description || "—"}</p>
                </div>
                <div className="flex gap-1.5 flex-wrap justify-end">
                  {t.verificationStatus !== "NOT_VERIFIED" && <Badge code={t.verificationStatus} />}
                  {t.isSystem && (
                    <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200 text-[11px] font-bold">Tizim</span>
                  )}
                </div>
              </div>
              <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-sm">
                {t.resultSymbol} = {t.formula}{" "}
                <span className="text-slate-500">({t.resultUnit})</span>
              </div>
              <div className="text-xs text-slate-500">
                O‘zgaruvchilar:{" "}
                <span className="font-mono font-semibold text-slate-700">
                  {t.variables.join(", ")}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => useTemplate(t)}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-bold hover:bg-sky-700"
                >
                  Bayonnoma yaratish
                </button>
              )}
              {user?.role === "ADMIN" && !t.isSystem && (
                <button
                  type="button"
                  onClick={() => handleDelete(t.id)}
                  className="px-3 py-1.5 rounded-lg bg-rose-100 text-rose-800 text-xs font-semibold"
                >
                  O‘chirish
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
