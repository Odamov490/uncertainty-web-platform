import React, { useEffect, useState } from "react";
import { TABLE_G1_NORMAL, TABLE_G1_RECTANGULAR } from "@shared/index";
import { Alert, Card, Field, Page, btn, inputClass } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { getLaboratoryApi, updateLaboratoryApi } from "../services/api";

const FIELDS = [
  ["name", "Laboratoriya nomi"],
  ["legalName", "Tashkilot (yuridik nomi)"],
  ["accreditationNo", "Akkreditatsiya raqami"],
  ["accreditationBody", "Akkreditatsiya organi"],
  ["headName", "Laboratoriya rahbari"],
  ["phone", "Telefon"],
  ["email", "Email"],
  ["address", "Manzil"],
] as const;

export function LaboratoryPage() {
  const { user, refresh } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [lab, setLab] = useState<any>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    getLaboratoryApi().then(setLab).catch((e) => setError(e.message));
  }, []);

  if (!lab) return <Page title="Laboratoriya"><Alert>{error}</Alert></Page>;

  const set = (k: string, v: unknown) => {
    setMsg("");
    setLab({ ...lab, [k]: v });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMsg("");
    try {
      const payload = Object.fromEntries(
        [...FIELDS.map(([k]) => k), "scope", "accreditedUntil", "coverageDistribution", "coverageProbability"].map((k) => [k, lab[k]])
      );
      await updateLaboratoryApi(payload);
      await refresh();
      setMsg("Saqlandi");
    } catch (err: any) {
      setError(err.message);
    }
  };

  const counts: Array<[string, number]> = [
    ["Xodimlar", lab._count.users],
    ["Uskunalar", lab._count.equipment],
    ["Bayonnomalar", lab._count.protocols],
    ["Metod verifikatsiyalari", lab._count.methodVerifications],
    ["Qurilma verifikatsiyalari", lab._count.equipmentVerifications],
    ["Malaka sinovlari", lab._count.proficiencyTests],
  ];

  return (
    <Page title={lab.name} lead={`Kabinet kodi: ${lab.code}. Rekvizitlar bosma hujjatlarning yuqori qismida chiqadi.`}>
      <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
        {counts.map(([label, n]) => (
          <div key={label} className="bg-white p-4">
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="text-2xl font-extrabold">{n}</dd>
          </div>
        ))}
      </dl>
      <form onSubmit={save} className="space-y-5">
        <fieldset disabled={!isAdmin} className="space-y-5">
          <Card title="Rekvizitlar">
            <div className="grid sm:grid-cols-2 gap-4">
              {FIELDS.map(([k, label]) => (
                <Field key={k} label={label}>
                  <input required={k === "name"} type={k === "email" ? "email" : "text"} value={lab[k]} onChange={(e) => set(k, e.target.value)} className={inputClass} />
                </Field>
              ))}
              <Field label="Akkreditatsiya amal qilish muddati">
                <input type="date" value={lab.accreditedUntil?.slice(0, 10) || ""} onChange={(e) => set("accreditedUntil", e.target.value)} className={inputClass} />
              </Field>
              <Field label="Akkreditatsiya sohasi" className="sm:col-span-2">
                <textarea rows={3} value={lab.scope} onChange={(e) => set("scope", e.target.value)} className={inputClass} />
              </Field>
            </div>
          </Card>
          <Card title="Yangi bayonnomalar uchun qamrov koeffitsienti">
            <Field label="Taqsimot, ehtimollik va k (ISO/IEC Guide 98-3, G.1-jadval)" className="max-w-md">
              <select
                value={`${lab.coverageDistribution}:${lab.coverageProbability}`}
                onChange={(e) => {
                  const [d, p] = e.target.value.split(":");
                  setMsg("");
                  setLab({ ...lab, coverageDistribution: d, coverageProbability: Number(p) });
                }}
                className={inputClass}
              >
                <optgroup label="Normal taqsimot">
                  {TABLE_G1_NORMAL.map((r) => <option key={r.p} value={`normal:${r.p}`}>{r.label}</option>)}
                </optgroup>
                <optgroup label="To‘g‘ri burchakli taqsimot">
                  {TABLE_G1_RECTANGULAR.map((r) => <option key={r.p} value={`rectangular:${r.p}`}>{r.label}</option>)}
                </optgroup>
              </select>
            </Field>
          </Card>
        </fieldset>
        <Alert>{error}</Alert>
        <Alert kind="ok">{msg}</Alert>
        {isAdmin ? (
          <button type="submit" className={btn.primary}>Saqlash</button>
        ) : (
          <p className="text-sm text-slate-500">Rekvizitlarni faqat kabinet administratori o‘zgartiradi.</p>
        )}
      </form>
    </Page>
  );
}
