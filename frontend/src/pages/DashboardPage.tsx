import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getDashboardApi } from "../services/api";

export function DashboardPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getDashboardApi()
      .then(setData)
      .catch((err: any) => setError(err?.message || "Yuklashda xato"));
  }, []);

  if (error) {
    return (
      <div className="p-6 text-rose-700 font-semibold text-sm">{error}</div>
    );
  }
  if (!data) {
    return (
      <div className="p-6 text-slate-500 text-sm">Yuklanmoqda...</div>
    );
  }

  const c = data.counts;

  return (
    <div className="max-w-[1300px] mx-auto px-5 py-6 space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Bosh sahifa</h1>
        <p className="text-xs text-slate-500">
          Laboratoriya noaniqlik hisoblashlari va verifikatsiya holati
        </p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-300 rounded-2xl p-4 shadow-sm">
          <div className="text-[11px] uppercase text-slate-500 font-bold">Bayonnoma (REVIEW)</div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">{c.pendingProtocols}</div>
        </div>
        <div className="bg-white border border-slate-300 rounded-2xl p-4 shadow-sm">
          <div className="text-[11px] uppercase text-slate-500 font-bold">Qurilma ver. (REVIEW)</div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">{c.pendingEqVer}</div>
        </div>
        <div className="bg-white border border-slate-300 rounded-2xl p-4 shadow-sm">
          <div className="text-[11px] uppercase text-slate-500 font-bold">Metod ver. (REVIEW)</div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">{c.pendingMeVer}</div>
        </div>
        <div className="bg-white border border-slate-300 rounded-2xl p-4 shadow-sm">
          <div className="text-[11px] uppercase text-slate-500 font-bold">Muddati yaqin (30 kun)</div>
          <div className="text-2xl font-extrabold text-sky-700 mt-1">{c.expiringEquipment}</div>
        </div>
        <div className="bg-white border border-slate-300 rounded-2xl p-4 shadow-sm">
          <div className="text-[11px] uppercase text-slate-500 font-bold">Bloklangan uskunalar</div>
          <div className="text-2xl font-extrabold text-rose-600 mt-1">{c.blockedEquipment}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent protocols */}
        <section className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm text-slate-900">Oxirgi bayonnomalar</h2>
            <Link to="/protocols" className="text-xs font-semibold text-sky-700 hover:underline">
              Hammasi →
            </Link>
          </div>
          {data.recentProtocols.length === 0 ? (
            <div className="text-xs text-slate-400">Hali bayonnoma yo‘q.</div>
          ) : (
            <ul className="divide-y text-sm">
              {data.recentProtocols.map((p: any) => (
                <li key={p.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <Link to={`/protocols/${p.id}`} className="font-mono font-bold text-sky-700 hover:underline">
                      {p.code}
                    </Link>
                    <div className="text-xs text-slate-500">{p.product || "—"} &middot; {p.date}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 border text-[11px] font-bold">
                    {p.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Blocked & expiring equipment */}
        <section className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm text-slate-900">E’tibor talab qiladigan uskunalar</h2>
            <Link to="/equipment" className="text-xs font-semibold text-sky-700 hover:underline">
              Reestr →
            </Link>
          </div>
          {data.blockedEquipment.length === 0 && data.expiringEquipment.length === 0 ? (
            <div className="text-xs text-emerald-700 font-semibold">
              ✔ Barcha uskunalar yaroqli va muddati o‘tmagan.
            </div>
          ) : (
            <ul className="divide-y text-xs space-y-1">
              {data.blockedEquipment.map((eq: any) => (
                <li key={`b-${eq.id}`} className="py-2 flex items-center justify-between">
                  <span className="font-semibold text-rose-800">
                    {eq.name} ({eq.serialNumber || eq.code || eq.param})
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 font-bold">
                    BLOCKED
                  </span>
                </li>
              ))}
              {data.expiringEquipment.map((eq: any) => (
                <li key={`e-${eq.id}`} className="py-2 flex items-center justify-between">
                  <span className="font-semibold text-slate-800">
                    {eq.name} ({eq.serialNumber || eq.code || eq.param})
                  </span>
                  <span className="text-amber-700 font-mono font-semibold">
                    {eq.nextVerificationDue ? new Date(eq.nextVerificationDue).toISOString().slice(0, 10) : "—"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Equipment Verifications */}
        <section className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm text-slate-900">Oxirgi qurilma verifikatsiyalari</h2>
            <Link to="/verification/equipment" className="text-xs font-semibold text-sky-700 hover:underline">
              Ochish →
            </Link>
          </div>
          {data.recentEqVer.length === 0 ? (
            <div className="text-xs text-slate-400">Hali yozuv yo‘q.</div>
          ) : (
            <ul className="divide-y text-xs">
              {data.recentEqVer.map((v: any) => (
                <li key={v.id} className="py-2 flex items-center justify-between">
                  <span>
                    <strong className="font-mono">{v.number}</strong> — {v.equipment?.name}
                  </span>
                  <span className="font-bold">{v.conclusion} ({v.status})</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Method Verifications */}
        <section className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm text-slate-900">Oxirgi metod verifikatsiyalari</h2>
            <Link to="/verification/method" className="text-xs font-semibold text-sky-700 hover:underline">
              Ochish →
            </Link>
          </div>
          {data.recentMeVer.length === 0 ? (
            <div className="text-xs text-slate-400">Hali yozuv yo‘q.</div>
          ) : (
            <ul className="divide-y text-xs">
              {data.recentMeVer.map((v: any) => (
                <li key={v.id} className="py-2 flex items-center justify-between">
                  <span>
                    <strong className="font-mono">{v.number}</strong> — {v.methodStandard || "—"}
                  </span>
                  <span className="font-bold">{v.conclusion} ({v.status})</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
