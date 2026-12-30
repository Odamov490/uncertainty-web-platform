import React, { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { EXECUTOR_CATEGORIES } from "@shared/index";
import { Alert, Field, btn, inputClass } from "../components/ui";
import { useAuth } from "../context/AuthContext";

export function LoginPage({ mode }: { mode: "login" | "register" }) {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    laboratoryName: "",
    laboratoryCode: "",
    accreditationNo: "",
    fullName: "",
    category: EXECUTOR_CATEGORIES[0] as string,
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });

  if (user && !busy) return <Navigate to="/dashboard" replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "login") {
        await login(form.email, form.password);
        navigate("/dashboard");
      } else {
        await register(form);
        navigate("/laboratory");
      }
    } catch (err: any) {
      setError(err?.message || "Xatolik yuz berdi");
      setBusy(false);
    }
  };

  const isLogin = mode === "login";
  return (
    <div className="min-h-screen bg-slate-100 flex flex-col items-center px-4 py-10">
      <Link to="/" className="font-extrabold text-xl text-[#0d3560] mb-6">SLM Noaniqlik</Link>
      <div className={`w-full ${isLogin ? "max-w-md" : "max-w-xl"} bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5`}>
        <div>
          <h1 className="text-xl font-extrabold">{isLogin ? "Kabinetga kirish" : "Laboratoriya kabinetini ochish"}</h1>
          {!isLogin && (
            <p className="text-sm text-slate-500 mt-1">
              Siz kabinet administratori bo‘lasiz. Xodimlaringizni keyin o‘zingiz qo‘shasiz.
            </p>
          )}
        </div>
        <Alert>{error}</Alert>
        <form onSubmit={submit} className="space-y-4">
          {!isLogin && (
            <>
              <Field label="Laboratoriya nomi">
                <input required value={form.laboratoryName} onChange={set("laboratoryName")} className={inputClass} />
              </Field>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Qisqa kod" hint="Hujjat raqamida chiqadi: SLM-2026-0001">
                  <input required pattern="[A-Za-z0-9]{2,8}" maxLength={8} title="2–8 ta lotin harfi yoki raqam" value={form.laboratoryCode} onChange={(e) => setForm({ ...form, laboratoryCode: e.target.value.toUpperCase() })} className={`${inputClass} font-mono`} />
                </Field>
                <Field label="Akkreditatsiya raqami (ixtiyoriy)">
                  <input value={form.accreditationNo} onChange={set("accreditationNo")} className={inputClass} />
                </Field>
                <Field label="Ism-familiyangiz">
                  <input required autoComplete="name" value={form.fullName} onChange={set("fullName")} className={inputClass} />
                </Field>
                <Field label="Lavozim">
                  <select value={form.category} onChange={set("category")} className={inputClass}>
                    {EXECUTOR_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </Field>
              </div>
            </>
          )}
          <Field label="Email">
            <input type="email" required autoComplete="email" value={form.email} onChange={set("email")} className={inputClass} />
          </Field>
          <Field label="Parol" hint={isLogin ? undefined : "Kamida 8 belgi"}>
            <input type="password" required minLength={isLogin ? undefined : 8} autoComplete={isLogin ? "current-password" : "new-password"} value={form.password} onChange={set("password")} className={inputClass} />
          </Field>
          <button type="submit" disabled={busy} className={`${btn.primary} w-full !py-2.5`}>
            {busy ? "Kuting..." : isLogin ? "Kirish" : "Kabinet ochish"}
          </button>
        </form>
        <p className="text-sm text-slate-600">
          {isLogin ? (
            <>Laboratoriyangiz hali yo‘qmi? <Link to="/register" className="font-semibold text-sky-800 underline">Kabinet oching</Link></>
          ) : (
            <>Kabinetingiz bormi? <Link to="/login" className="font-semibold text-sky-800 underline">Kiring</Link></>
          )}
        </p>
      </div>
    </div>
  );
}
