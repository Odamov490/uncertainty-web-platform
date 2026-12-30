import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Badge, Card, DataTable, Field, Page, btn, canWriteRole, inputClass } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { createEquipmentApi, deleteEquipmentApi, listEquipmentApi, updateEquipmentApi } from "../services/api";
import type { EquipmentCatalogItem } from "../types/platform";

const EMPTY = {
  code: "",
  param: "",
  name: "",
  type: "",
  serialNumber: "",
  range: "",
  unit: "",
  error: "",
  mode: "abs",
  certificateNo: "",
  calibratedAt: "",
  validUntil: "",
  verificationIntervalDays: 365,
  status: "ACTIVE",
  notes: "",
};
type Form = typeof EMPTY;

export function EquipmentPage() {
  const { user } = useAuth();
  const canEdit = canWriteRole(user?.role);
  const [items, setItems] = useState<EquipmentCatalogItem[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const load = () => listEquipmentApi().then(setItems).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const close = () => { setForm(null); setEditingId(null); };
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => f && { ...f, [k]: k === "verificationIntervalDays" ? Number(e.target.value) : e.target.value });

  const edit = (it: EquipmentCatalogItem) => {
    setEditingId(it.id);
    setForm({
      ...(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, (it as any)[k] ?? ""])) as Form),
      calibratedAt: it.calibratedAt?.slice(0, 10) || "",
      validUntil: it.validUntil?.slice(0, 10) || "",
      status: it.status === "EXPIRED" ? "ACTIVE" : it.status,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setError("");
    setMsg("");
    try {
      if (editingId) await updateEquipmentApi(editingId, form as any);
      else await createEquipmentApi(form as any);
      setMsg(editingId ? "Uskuna yangilandi" : "Uskuna qo‘shildi");
      close();
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const remove = async (it: EquipmentCatalogItem) => {
    if (!window.confirm(`“${it.name}” o‘chirilsinmi?`)) return;
    setError("");
    try {
      await deleteEquipmentApi(it.id);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const q = search.trim().toLowerCase();
  const shown = items.filter(
    (it) =>
      (!status || it.status === status) &&
      (!q || [it.name, it.code, it.serialNumber, it.certificateNo, it.param].some((x) => x?.toLowerCase().includes(q)))
  );

  return (
    <Page
      title="Uskunalar reestri"
      lead="Kalibrlash sertifikati, amal qilish muddati va tekshiruv tarixi"
      actions={canEdit && !form && <button type="button" onClick={() => setForm(EMPTY)} className={btn.primary}>Uskuna qo‘shish</button>}
    >
      <Alert>{error}</Alert>
      <Alert kind="ok">{msg}</Alert>
      {form && (
        <Card title={editingId ? "Uskunani tahrirlash" : "Yangi uskuna"}>
          <form onSubmit={save} className="space-y-4">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Field label="Uskuna nomi" className="lg:col-span-2"><input required value={form.name} onChange={set("name")} className={inputClass} /></Field>
              <Field label="Turi / modeli"><input value={form.type} onChange={set("type")} className={inputClass} /></Field>
              <Field label="Ichki kod"><input value={form.code} onChange={set("code")} className={inputClass} /></Field>
              <Field label="Seriya raqami"><input value={form.serialNumber} onChange={set("serialNumber")} className={inputClass} /></Field>
              <Field label="O‘lchanadigan kattalik" hint="Formuladagi belgi: F, l, m"><input required value={form.param} onChange={set("param")} className={inputClass} /></Field>
              <Field label="Diapazon"><input value={form.range} onChange={set("range")} className={inputClass} /></Field>
              <Field label="Birlik"><input value={form.unit} onChange={set("unit")} className={inputClass} /></Field>
              <Field label="Xatolik / noaniqlik U"><input required value={form.error} onChange={set("error")} className={inputClass} /></Field>
              <Field label="U turi">
                <select value={form.mode} onChange={set("mode")} className={inputClass}>
                  <option value="abs">Mutlaq ({form.unit || "birlik"})</option>
                  <option value="pct">Nisbiy (%)</option>
                </select>
              </Field>
              <Field label="Sertifikat raqami"><input value={form.certificateNo} onChange={set("certificateNo")} className={inputClass} /></Field>
              <Field label="Holat">
                <select value={form.status} onChange={set("status")} className={inputClass}>
                  <option value="ACTIVE">Faol</option>
                  <option value="BLOCKED">Bloklangan</option>
                  <option value="RETIRED">Hisobdan chiqarilgan</option>
                </select>
              </Field>
              <Field label="Kalibrlangan sana"><input type="date" value={form.calibratedAt} onChange={set("calibratedAt")} className={inputClass} /></Field>
              <Field label="Amal qilish muddati"><input type="date" value={form.validUntil} onChange={set("validUntil")} className={inputClass} /></Field>
              <Field label="Ichki tekshiruv oralig‘i (kun)"><input type="number" min={1} max={3650} required value={form.verificationIntervalDays} onChange={set("verificationIntervalDays")} className={inputClass} /></Field>
              <Field label="Izoh"><input value={form.notes} onChange={set("notes")} className={inputClass} /></Field>
            </div>
            <div className="flex gap-2">
              <button type="submit" className={btn.primary}>Saqlash</button>
              <button type="button" onClick={close} className={btn.ghost}>Bekor qilish</button>
            </div>
          </form>
        </Card>
      )}
      <div className="flex gap-3 flex-wrap">
        <input aria-label="Qidirish" placeholder="Nomi, kodi, seriya yoki sertifikat raqami" value={search} onChange={(e) => setSearch(e.target.value)} className={`${inputClass} !w-auto flex-1 min-w-[220px]`} />
        <select aria-label="Holat" value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputClass} !w-auto`}>
          <option value="">Barcha holatlar</option>
          <option value="ACTIVE">Faol</option>
          <option value="EXPIRED">Muddati o‘tgan</option>
          <option value="BLOCKED">Bloklangan</option>
          <option value="RETIRED">Hisobdan chiqarilgan</option>
        </select>
      </div>
      <DataTable head={["Uskuna", "Kattalik", "Diapazon", "Xatolik", "Sertifikat", "Amal qiladi", "Holat", ""]} empty={items.length ? "Mos uskuna topilmadi." : "Reestr bo‘sh. Birinchi uskunani qo‘shing."} isEmpty={!shown.length}>
        {shown.map((it) => (
          <tr key={it.id}>
            <td>
              <Link to={`/equipment/${it.id}`} className="font-semibold text-sky-900 hover:underline">{it.name}</Link>
              <div className="text-xs text-slate-500 font-mono">{[it.code, it.serialNumber].filter(Boolean).join(" · ")}</div>
            </td>
            <td className="font-mono font-bold">{it.param}</td>
            <td className="font-mono text-xs whitespace-nowrap">{it.range} {it.unit}</td>
            <td className="font-mono text-xs whitespace-nowrap">{it.error} {it.mode === "pct" ? "%" : it.unit}</td>
            <td className="text-xs">{it.certificateNo || "—"}</td>
            <td className="text-xs whitespace-nowrap">{it.validUntil?.slice(0, 10) || "—"}</td>
            <td><Badge code={it.status} /></td>
            <td className="text-right whitespace-nowrap">
              {canEdit && (
                <>
                  <button type="button" onClick={() => edit(it)} className="text-sm font-semibold text-sky-800 hover:underline">Tahrirlash</button>
                  <button type="button" onClick={() => remove(it)} className="ml-3 text-sm font-semibold text-rose-700 hover:underline">O‘chirish</button>
                </>
              )}
            </td>
          </tr>
        ))}
      </DataTable>
    </Page>
  );
}
