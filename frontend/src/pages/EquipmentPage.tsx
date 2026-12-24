import React, { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import {
  createEquipmentApi,
  deleteEquipmentApi,
  listEquipmentApi,
  updateEquipmentApi,
} from "../services/api";
import type { EquipmentCatalogItem, UncertaintyMode } from "../types/platform";

export function EquipmentPage() {
  const { user } = useAuth();
  const canEdit = user?.role === "ADMIN" || user?.role === "ENGINEER";

  const [items, setItems] = useState<EquipmentCatalogItem[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: "",
    param: "F",
    name: "",
    range: "",
    unit: "",
    error: "0",
    mode: "abs" as UncertaintyMode,
    serialNumber: "",
    notes: "",
  });
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const load = async () => {
    try {
      setItems(await listEquipmentApi());
    } catch (err: any) {
      setError(err?.message || "Yuklashda xato");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      code: "",
      param: "F",
      name: "",
      range: "",
      unit: "",
      error: "0",
      mode: "abs",
      serialNumber: "",
      notes: "",
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMsg("");
    try {
      if (editingId) {
        await updateEquipmentApi(editingId, form);
        setMsg("Uskuna yangilandi.");
      } else {
        await createEquipmentApi(form);
        setMsg("Yangi uskuna qo‘shildi.");
      }
      resetForm();
      load();
    } catch (err: any) {
      setError(err?.message || "Saqlashda xato");
    }
  };

  const handleEdit = (item: EquipmentCatalogItem) => {
    setEditingId(item.id);
    setForm({
      code: item.code || "",
      param: item.param,
      name: item.name,
      range: item.range,
      unit: item.unit,
      error: item.error,
      mode: item.mode,
      serialNumber: item.serialNumber || "",
      notes: item.notes || "",
    });
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Uskunani katalogdan o‘chirishni tasdiqlaysizmi?")) return;
    try {
      await deleteEquipmentApi(id);
      load();
    } catch (err: any) {
      setError(err?.message || "O‘chirishda xato");
    }
  };

  return (
    <div className="max-w-[1300px] mx-auto px-5 py-6 space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">01B. Uskunalar katalogi</h1>
        <p className="text-xs text-slate-500">
          O‘lchov uskunalari ma’lumotnomasi — bayonnomaga bir bosish bilan qo‘shish mumkin
        </p>
      </div>

      {error && (
        <div className="px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}
      {msg && (
        <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {msg}
        </div>
      )}

      {canEdit && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-300 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3"
        >
          <input
            placeholder="Kod (EQ-F-01)"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            className="px-3 py-1.5 border rounded-lg text-sm font-mono"
          />
          <input
            required
            placeholder="Kattalik (F, l, b)"
            value={form.param}
            onChange={(e) => setForm({ ...form, param: e.target.value })}
            className="px-3 py-1.5 border rounded-lg text-sm font-mono"
          />
          <input
            required
            placeholder="Uskuna nomi"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="px-3 py-1.5 border rounded-lg text-sm md:col-span-2"
          />
          <input
            placeholder="Seriya №"
            value={form.serialNumber}
            onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
            className="px-3 py-1.5 border rounded-lg text-sm font-mono"
          />
          <input
            placeholder="Diapazon (0-1000)"
            value={form.range}
            onChange={(e) => setForm({ ...form, range: e.target.value })}
            className="px-3 py-1.5 border rounded-lg text-sm font-mono"
          />
          <input
            placeholder="Birlik (N, mm)"
            value={form.unit}
            onChange={(e) => setForm({ ...form, unit: e.target.value })}
            className="px-3 py-1.5 border rounded-lg text-sm font-mono"
          />
          <input
            placeholder="Xatolik (0.36)"
            value={form.error}
            onChange={(e) => setForm({ ...form, error: e.target.value })}
            className="px-3 py-1.5 border rounded-lg text-sm font-mono"
          />
          <select
            value={form.mode}
            onChange={(e) => setForm({ ...form, mode: e.target.value as UncertaintyMode })}
            className="px-3 py-1.5 border rounded-lg text-sm"
          >
            <option value="pct">%</option>
            <option value="abs">abs (birlik)</option>
          </select>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 px-3 py-1.5 rounded-lg bg-sky-600 text-white font-bold text-sm hover:bg-sky-700"
            >
              {editingId ? "Yangilash" : "+ Qo‘shish"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-1.5 rounded-lg border text-sm font-semibold"
              >
                Bekor
              </button>
            )}
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b text-xs uppercase text-slate-600 text-left">
                <th className="p-3">Kod</th>
                <th className="p-3">Kattalik</th>
                <th className="p-3">Uskuna nomi</th>
                <th className="p-3">Diapazon</th>
                <th className="p-3">Birlik</th>
                <th className="p-3">Xatolik</th>
                <th className="p-3">Seriya №</th>
                {canEdit && <th className="p-3 text-right">Amallar</th>}
              </tr>
            </thead>
            <tbody className="divide-y">
              {items.map((eq) => (
                <tr key={eq.id} className="hover:bg-slate-50">
                  <td className="p-3 font-mono text-xs">{eq.code || "—"}</td>
                  <td className="p-3 font-mono font-bold text-sky-700">{eq.param}</td>
                  <td className="p-3 font-semibold">{eq.name}</td>
                  <td className="p-3 font-mono text-xs">{eq.range || "—"}</td>
                  <td className="p-3 font-mono text-xs">{eq.unit || "—"}</td>
                  <td className="p-3 font-mono text-xs">
                    {eq.error} {eq.mode === "pct" ? "%" : eq.unit || "abs"}
                  </td>
                  <td className="p-3 font-mono text-xs">{eq.serialNumber || "—"}</td>
                  {canEdit && (
                    <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleEdit(eq)}
                        className="px-2.5 py-1 rounded bg-sky-100 text-sky-800 text-xs font-semibold"
                      >
                        Tahrirlash
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(eq.id)}
                        className="px-2.5 py-1 rounded bg-rose-100 text-rose-800 text-xs font-semibold"
                      >
                        O‘chirish
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
