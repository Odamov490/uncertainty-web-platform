import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getDashboardApi } from "../services/api";

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getDashboardApi()
      .then(setData)
      .catch((err: any) => setError(err?.message || "Yuklashda xato"));
  }, []);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Xayrli tong" : hour < 18 ? "Xayrli kun" : "Xayrli kech";

  const c = data?.counts || {
    pendingProtocols: 0,
    pendingEqVer: 0,
    pendingMeVer: 0,
    expiringEquipment: 0,
    blockedEquipment: 0,
  };

  return (
    <div className="max-w-[1320px] mx-auto px-6 py-6 space-y-5">
      {/* Greeting */}
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">
          {greeting}, {user?.fullName || "Mutaxassis"}!
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          {user?.category || "Laboratoriya"} &middot; {user?.role}
        </p>
      </div>

      {error && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {/* Tezkor havolalar (matching SLM Admin card) */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-bold text-sm text-slate-900">☆ Tezkor havolalar</div>
          <Link to="/settings" className="text-xs text-slate-500 hover:text-slate-800 font-semibold">
            Sozlash
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/protocols"
            className="px-3.5 py-2 rounded-lg bg-[#0d3560]/5 border border-[#0d3560]/15 text-[#0d3560] text-xs font-bold hover:bg-[#0d3560]/10"
          >
            Noaniqlik bayonnomalari
          </Link>
          <Link
            to="/verification/method"
            className="px-3.5 py-2 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold hover:bg-sky-100"
          >
            Verifikatsiya (Metod)
          </Link>
          <Link
            to="/verification/equipment"
            className="px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold hover:bg-emerald-100"
          >
            Verifikatsiya (Qurilma)
          </Link>
          <Link
            to="/verification/control-charts"
            className="px-3.5 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold hover:bg-amber-100"
          >
            Nazorat kartalari
          </Link>
          <Link
            to="/equipment"
            className="px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold hover:bg-slate-100"
          >
            Uskunalar reestri
          </Link>
        </div>
      </section>

      {/* KPI Cards (matching SLM Admin style) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700 font-bold text-lg">
            ∑
          </div>
          <div>
            <div className="text-2xl font-extrabold text-slate-900">{c.pendingProtocols}</div>
            <div className="text-xs text-slate-500">Tasdiqlash kutilayotgan bayonnoma</div>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-sky-50 flex items-center justify-center text-sky-700 font-bold text-lg">
            ⚗
          </div>
          <div>
            <div className="text-2xl font-extrabold text-slate-900">{c.pendingMeVer}</div>
            <div className="text-xs text-slate-500">Metod verifikatsiyasi (REVIEW)</div>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-700 font-bold text-lg">
            ⏱
          </div>
          <div>
            <div className="text-2xl font-extrabold text-slate-900">{c.expiringEquipment}</div>
            <div className="text-xs text-slate-500">Muddati yaqin uskunalar (30 kun)</div>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-rose-50 flex items-center justify-center text-rose-700 font-bold text-lg">
            !
          </div>
          <div>
            <div className="text-2xl font-extrabold text-rose-700">{c.blockedEquipment}</div>
            <div className="text-xs text-slate-500">Bloklangan uskunalar</div>
          </div>
        </div>
      </div>

      {/* Lists */}
      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-slate-900">Oxirgi noaniqlik bayonnomalari</h2>
              <Link to="/protocols" className="text-xs font-semibold text-sky-700 hover:underline">
                Barchasi →
              </Link>
            </div>
            {data.recentProtocols.length === 0 ? (
              <div className="text-xs text-slate-400">Hali bayonnoma yo‘q.</div>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {data.recentProtocols.map((p: any) => (
                  <li key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <Link to={`/protocols/${p.id}`} className="font-mono font-bold text-[#0d3560] hover:underline">
                        {p.code}
                      </Link>
                      <div className="text-xs text-slate-500">{p.product || "—"} &middot; {p.date}</div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-bold">
                      {p.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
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
              <ul className="divide-y divide-slate-100 text-xs">
                {data.blockedEquipment.map((eq: any) => (
                  <li key={`b-${eq.id}`} className="py-2.5 flex items-center justify-between">
                    <span className="font-semibold text-rose-800">{eq.name} ({eq.serialNumber || eq.code})</span>
                    <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 font-bold">
                      BLOCKED
                    </span>
                  </li>
                ))}
                {data.expiringEquipment.map((eq: any) => (
                  <li key={`e-${eq.id}`} className="py-2.5 flex items-center justify-between">
                    <span className="font-semibold text-slate-800">{eq.name} ({eq.serialNumber || eq.code})</span>
                    <span className="text-amber-700 font-mono font-semibold">
                      {eq.nextVerificationDue ? new Date(eq.nextVerificationDue).toISOString().slice(0, 10) : "—"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
