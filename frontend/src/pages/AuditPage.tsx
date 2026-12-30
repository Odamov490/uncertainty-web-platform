import { useEffect, useState } from "react";
import { ROLE_LABEL } from "../components/ui";
import { listAuditApi } from "../services/api";

export function AuditPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    listAuditApi()
      .then(setLogs)
      .catch((err: any) => setError(err?.message || "Yuklashda xato"));
  }, []);

  return (
    <div className="max-w-[1300px] mx-auto px-5 py-6 space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Audit jurnali</h1>
        <p className="text-xs text-slate-500">Kim, qachon, qaysi hujjat ustida qanday amal bajarganligi</p>
      </div>
      {error && <div className="px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">{error}</div>}
      <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b text-left uppercase text-slate-600">
                <th className="p-3">Vaqt</th>
                <th className="p-3">Foydalanuvchi</th>
                <th className="p-3">Amal</th>
                <th className="p-3">Obyekt</th>
                <th className="p-3">Tafsilotlar</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {logs.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50">
                  <td className="p-2.5 font-mono whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="p-2.5 font-semibold">{l.user?.fullName || "Tizim"} <span className="text-slate-400">{l.user && `(${ROLE_LABEL[l.user.role as keyof typeof ROLE_LABEL]})`}</span></td>
                  <td className="p-2.5 font-mono font-bold text-sky-800">{l.action}</td>
                  <td className="p-2.5 font-mono">{l.entityType} <span className="text-slate-400">{l.entityId}</span></td>
                  <td className="p-2.5 font-mono text-slate-600">{JSON.stringify(l.details)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
