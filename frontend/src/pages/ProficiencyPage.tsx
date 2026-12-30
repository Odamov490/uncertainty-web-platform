import React, { useEffect, useMemo, useState } from "react";
import { evaluateProficiency, fmt } from "@shared/index";
import { Alert, Badge, Card, DataTable, Field, Page, btn, canWriteRole, inputClass } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { createProficiencyApi, listProficiencyApi, updateProficiencyApi } from "../services/api";

const today = () => new Date().toLocaleDateString("sv-SE");
const EMPTY = { provider: "", scheme: "", round: "", date: today(), analyte: "", methodStandard: "", unit: "", correctiveAction: "" };
const EMPTY_DATA = { xLab: "", xRef: "", uLab: "", uRef: "", sigmaPt: "" };
const INFO = [["provider", "Provayder"], ["scheme", "Dastur nomi"], ["round", "Raund"], ["analyte", "Ko‘rsatkich"], ["methodStandard", "Metod"], ["unit", "Birlik"]] as const;
const VALUES = [["xLab", "Bizning natija x"], ["xRef", "Belgilangan qiymat x_pt"], ["sigmaPt", "σ_pt"], ["uLab", "U_lab (k = 2)"], ["uRef", "U(x_pt) (k = 2)"]] as const;

export function ProficiencyPage() {
  const { user } = useAuth();
  const write = canWriteRole(user?.role);
  const [items, setItems] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [data, setData] = useState(EMPTY_DATA);
  const [error, setError] = useState("");
  const load = () => listProficiencyApi().then(setItems).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const preview = useMemo(() => {
    try { return evaluateProficiency(data); } catch { return null; }
  }, [data]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await createProficiencyApi({ ...form, data });
      setForm(EMPTY);
      setData(EMPTY_DATA);
      setOpen(false);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const editAction = async (x: any) => {
    const text = window.prompt("Tuzatuvchi chora:", x.correctiveAction);
    if (text === null) return;
    try {
      await updateProficiencyApi(x.id, text);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const score = (v: number | null) => (v === null ? "—" : fmt(v, 2));
  return (
    <Page
      title="Malaka sinovlari"
      lead="Laboratoriyalararo taqqoslash natijalari (ISO/IEC 17025, 7.7.2-band; baholash ISO 13528 bo‘yicha)"
      actions={write && !open && <button type="button" onClick={() => setOpen(true)} className={btn.primary}>Natija qo‘shish</button>}
    >
      <Alert>{error}</Alert>
      {open && (
        <Card title="Yangi raund natijasi">
          <form onSubmit={save} className="space-y-4">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {INFO.map(([k, label]) => (
                <Field key={k} label={label}><input required={k === "provider"} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className={inputClass} /></Field>
              ))}
              <Field label="Sana"><input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputClass} /></Field>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {VALUES.map(([k, label]) => (
                <Field key={k} label={label}><input required={k === "xLab" || k === "xRef"} value={data[k]} onChange={(e) => setData({ ...data, [k]: e.target.value })} className={`${inputClass} font-mono`} /></Field>
              ))}
            </div>
            {preview ? (
              <div className="text-sm flex flex-wrap items-center gap-x-5 gap-y-2">
                <Badge code={preview.conclusion} />
                <span className="font-mono">z = {score(preview.z)}</span>
                {preview.zPrime !== null && <span className="font-mono">z′ = {score(preview.zPrime)} (u(x_pt) &gt; 0,3·σ_pt)</span>}
                <span className="font-mono">En = {score(preview.en)}</span>
              </div>
            ) : (
              <p className="text-sm text-slate-500">x va x_pt bilan birga σ_pt (z uchun) yoki U_lab va U(x_pt) (En uchun) kiriting.</p>
            )}
            {preview && preview.conclusion !== "QONIQARLI" && (
              <Field label="Tuzatuvchi chora"><textarea rows={2} value={form.correctiveAction} onChange={(e) => setForm({ ...form, correctiveAction: e.target.value })} className={inputClass} /></Field>
            )}
            <div className="flex gap-2">
              <button type="submit" className={btn.primary}>Saqlash</button>
              <button type="button" onClick={() => setOpen(false)} className={btn.ghost}>Bekor qilish</button>
            </div>
          </form>
        </Card>
      )}
      <DataTable head={["Raqam", "Sana", "Provayder / raund", "Ko‘rsatkich", "x / x_pt", "z", "z′", "En", "Baho", "Tuzatuvchi chora"]} empty="Hali natija kiritilmagan." isEmpty={!items.length}>
        {items.map((x) => (
          <tr key={x.id}>
            <td className="font-mono font-bold whitespace-nowrap">{x.number}</td>
            <td className="whitespace-nowrap">{x.date}</td>
            <td><span className="font-semibold">{x.provider}</span><div className="text-xs text-slate-500">{[x.scheme, x.round].filter(Boolean).join(", ")}</div></td>
            <td>{x.analyte || "—"}</td>
            <td className="font-mono whitespace-nowrap">{x.data.xLab} / {x.data.xRef} {x.unit}</td>
            <td className="font-mono">{score(x.result.z)}</td>
            <td className="font-mono">{score(x.result.zPrime)}</td>
            <td className="font-mono">{score(x.result.en)}</td>
            <td><Badge code={x.conclusion} /></td>
            <td className="text-xs max-w-[220px]">
              {x.correctiveAction || (x.conclusion === "QONIQARLI" ? "—" : <span className="text-rose-800 font-semibold">Yozilmagan</span>)}
              {write && x.conclusion !== "QONIQARLI" && <button type="button" onClick={() => editAction(x)} className="block mt-1 font-semibold text-sky-800 hover:underline">Tahrirlash</button>}
            </td>
          </tr>
        ))}
      </DataTable>
    </Page>
  );
}
