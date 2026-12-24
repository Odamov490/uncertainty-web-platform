import React, { useEffect, useState } from "react";
import { EXECUTOR_CATEGORIES } from "@shared/index";
import { createUserApi, listUsersApi, updateUserApi } from "../services/api";

export function UsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    email: "",
    password: "",
    fullName: "",
    category: EXECUTOR_CATEGORIES[2] as string,
    role: "EXECUTOR",
  });

  const load = async () => {
    try {
      setUsers(await listUsersApi());
    } catch (err: any) {
      setError(err?.message || "Yuklashda xato");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await createUserApi(form);
      setForm({ email: "", password: "", fullName: "", category: EXECUTOR_CATEGORIES[2], role: "EXECUTOR" });
      load();
    } catch (err: any) {
      setError(err?.message || "Yaratishda xato");
    }
  };

  const toggleActive = async (u: any) => {
    await updateUserApi(u.id, { isActive: !u.isActive });
    load();
  };

  const changeRole = async (u: any, role: string) => {
    await updateUserApi(u.id, { role });
    load();
  };

  return (
    <div className="max-w-[1200px] mx-auto px-5 py-6 space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Xodimlar va rollar</h1>
        <p className="text-xs text-slate-500">RBAC: ADMIN, METROLOGIST, EXECUTOR, VIEWER</p>
      </div>
      {error && <div className="px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">{error}</div>}

      <form onSubmit={handleCreate} className="bg-white border border-slate-300 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3">
        <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-1.5 border rounded-lg text-sm" />
        <input required type="password" placeholder="Parol (>=6)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="px-3 py-1.5 border rounded-lg text-sm" />
        <input required placeholder="Ism familiya" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="px-3 py-1.5 border rounded-lg text-sm" />
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-1.5 border rounded-lg text-sm">
          {EXECUTOR_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="flex gap-2">
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="flex-1 px-2 py-1.5 border rounded-lg text-sm">
            <option value="ADMIN">ADMIN</option>
            <option value="METROLOGIST">METROLOGIST</option>
            <option value="EXECUTOR">EXECUTOR</option>
            <option value="VIEWER">VIEWER</option>
          </select>
          <button type="submit" className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-sm font-bold">+</button>
        </div>
      </form>

      <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-sm">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b text-xs uppercase text-slate-600 text-left">
              <th className="p-3">Xodim</th>
              <th className="p-3">Email</th>
              <th className="p-3">Toifa</th>
              <th className="p-3">Rol</th>
              <th className="p-3">Holat</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="p-3 font-semibold">{u.fullName}</td>
                <td className="p-3 font-mono text-xs">{u.email}</td>
                <td className="p-3 text-xs">{u.category}</td>
                <td className="p-3">
                  <select value={u.role} onChange={(e) => changeRole(u, e.target.value)} className="px-2 py-1 border rounded text-xs font-bold">
                    <option value="ADMIN">ADMIN</option>
                    <option value="METROLOGIST">METROLOGIST</option>
                    <option value="EXECUTOR">EXECUTOR</option>
                    <option value="ENGINEER">ENGINEER</option>
                    <option value="REVIEWER">REVIEWER</option>
                    <option value="VIEWER">VIEWER</option>
                  </select>
                </td>
                <td className="p-3">
                  <button
                    type="button"
                    onClick={() => toggleActive(u)}
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                      u.isActive ? "bg-emerald-100 text-emerald-800 border-emerald-200" : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {u.isActive ? "Faol" : "O‘chirilgan"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
