import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { EXECUTOR_CATEGORIES } from "@shared/index";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("admin@s-lab.uz");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [category, setCategory] = useState<string>(EXECUTOR_CATEGORIES[2]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register({ email, password, fullName, category });
      }
      navigate("/protocols");
    } catch (err: any) {
      setError(err?.message || "Xatolik yuz berdi");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-100 via-sky-50 to-emerald-50 p-4">
      <div className="w-full max-w-md bg-white border border-slate-300 rounded-2xl shadow-lg p-7 space-y-5">
        <div className="text-center space-y-1">
          <h1 className="text-xl font-extrabold text-slate-900">
            Universal Noaniqlik Platformasi
          </h1>
          <p className="text-xs text-slate-500">
            ISO/IEC Guide 98-3 &middot; ILAC-G8:09/2019 &middot; Ko‘p foydalanuvchili tizim
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={`py-1.5 rounded-lg text-sm font-semibold ${
              mode === "login" ? "bg-white shadow text-slate-900" : "text-slate-500"
            }`}
          >
            Kirish
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
            }}
            className={`py-1.5 rounded-lg text-sm font-semibold ${
              mode === "register" ? "bg-white shadow text-slate-900" : "text-slate-500"
            }`}
          >
            Ro‘yxatdan o‘tish
          </button>
        </div>

        {error && (
          <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "register" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Ism familiya
                </label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Karimov S.F."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Toifa / lavozim
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {EXECUTOR_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Parol</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm disabled:opacity-60"
          >
            {busy ? "Yuklanmoqda..." : mode === "login" ? "Tizimga kirish" : "Akkaunt yaratish"}
          </button>
        </form>

        <div className="border-t border-slate-200 pt-3 text-[11px] text-slate-500 space-y-1">
          <div className="font-semibold text-slate-700">Seed demo hisoblar:</div>
          <div className="font-mono">admin@s-lab.uz &middot; reviewer@s-lab.uz &middot; engineer@s-lab.uz &middot; viewer@s-lab.uz</div>
          <div>Standart parol: <span className="font-mono font-semibold">Lab2026!</span></div>
        </div>
      </div>
    </div>
  );
}
