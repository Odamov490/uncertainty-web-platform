import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FORMULA_PRESETS } from "@shared/index";
import { useAuth } from "../context/AuthContext";
import { createProtocolApi } from "../services/api";

interface NavItem {
  to: string;
  label: string;
  exact?: boolean;
  icon: React.ReactNode;
}

const Icon = {
  grid: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  ),
  plus: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
    </svg>
  ),
  user: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <circle cx="12" cy="8" r="4" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 20c0-4 3.6-6 8-6s8 2 8 6" />
    </svg>
  ),
  sigma: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M18 5H7l6 7-6 7h11" />
    </svg>
  ),
  flask: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 3h6m-5 0v6l-5 9a2 2 0 001.7 3h10.6A2 2 0 0019 18l-5-9V3" />
    </svg>
  ),
  gauge: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l4-4M4.9 19a9 9 0 1114.2 0" />
    </svg>
  ),
  chart: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M6 15l4-4 4 3 4-6" />
    </svg>
  ),
  book: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3V4z" />
    </svg>
  ),
  wrench: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.7 6.3a4 4 0 00-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 005.4-5.4l-2.6 2.6-2-2 2.6-2.6z" />
    </svg>
  ),
  users: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16 11a4 4 0 10-8 0 4 4 0 008 0zm4 9a6 6 0 00-16 0" />
    </svg>
  ),
  shield: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l8 4v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V7l8-4z" />
    </svg>
  ),
  settings: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <circle cx="12" cy="12" r="3" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.68.28 1.5.28 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
    </svg>
  ),
  chevron: (open: boolean) => (
    <svg className={`w-3.5 h-3.5 transition-transform ${open ? "" : "rotate-180"}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
    </svg>
  ),
};

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openOps, setOpenOps] = useState(true);
  const [openCat, setOpenCat] = useState(true);
  const [openSys, setOpenSys] = useState(true);
  const [nowText, setNowText] = useState("");

  const isAdmin = user?.role === "ADMIN";
  const canCreate = user?.role !== "VIEWER";

  useEffect(() => {
    const update = () => {
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      setNowText(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`);
    };
    update();
    const timer = window.setInterval(update, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const handleNewCalc = async () => {
    try {
      const p = FORMULA_PRESETS[0];
      const created = await createProtocolApi({
        date: new Date().toISOString().slice(0, 10),
        product: "Yangi o‘lchov",
        normStd: p.normStd,
        methodStd: p.methodStd,
        resultSymbol: p.resultSymbol,
        resultUnit: p.resultUnit,
        formula: p.formula,
        variables: p.variables,
        meta: p.meta,
        equipment: p.equipment,
        rows: p.rows,
        correlations: p.correlations,
        executors: user ? [{ cat: user.category, name: user.fullName }] : [],
        normMin: p.normMin,
        normMax: p.normMax,
        precisionMode: "auto",
      });
      navigate(`/protocols/${created.id}`);
      setMenuOpen(false);
    } catch {
      navigate("/protocols");
    }
  };

  const renderItem = (item: NavItem) => {
    const active = item.exact
      ? location.pathname === item.to
      : location.pathname.startsWith(item.to);
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={() => setMenuOpen(false)}
        className={`flex items-center gap-3 px-3 py-2 rounded-lg text-[13.5px] font-medium transition ${
          active
            ? "bg-white/15 text-white shadow-inner"
            : "text-slate-200/90 hover:bg-white/10 hover:text-white"
        }`}
      >
        <span className={active ? "text-white" : "text-sky-200/80"}>{item.icon}</span>
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  const topItems: NavItem[] = [
    { to: "/dashboard", label: "Dashboard", exact: true, icon: Icon.grid },
    { to: "/settings", label: "Mening profilim", exact: true, icon: Icon.user },
  ];

  const opsItems: NavItem[] = [
    { to: "/protocols", label: "Noaniqlik", icon: Icon.sigma },
    { to: "/verification/method", label: "Verifikatsiya (Metod)", icon: Icon.flask },
    { to: "/verification/equipment", label: "Verifikatsiya (Qurilma)", icon: Icon.gauge },
    { to: "/verification/control-charts", label: "Nazorat kartalari", icon: Icon.chart },
  ];

  const catalogItems: NavItem[] = [
    { to: "/templates", label: "Shablonlar", icon: Icon.book },
    { to: "/equipment", label: "Uskunalar", icon: Icon.wrench },
    ...(isAdmin ? [{ to: "/users", label: "Mutaxassislar", icon: Icon.users }] : []),
  ];

  const sysItems: NavItem[] = [
    ...(isAdmin ? [{ to: "/audit", label: "Audit", icon: Icon.shield }] : []),
    { to: "/settings", label: "Sozlamalar", exact: true, icon: Icon.settings },
  ];

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-900 flex">
      {/* Mobile backdrop */}
      {menuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden no-print"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* SLM Dark Navy Sidebar */}
      <aside
        className={`${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0 fixed lg:sticky top-0 left-0 h-screen w-[248px] shrink-0 z-40 transition-transform duration-200 flex flex-col text-white no-print`}
        style={{
          background: "linear-gradient(180deg, #0b2d52 0%, #0d3560 55%, #0a2645 100%)",
        }}
      >
        {/* Brand Header */}
        <Link
          to="/dashboard"
          className="flex items-center gap-3 px-5 py-4 border-b border-white/10 shrink-0"
        >
          <span className="w-8 h-8 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <circle cx="12" cy="12" r="3" />
              <circle cx="12" cy="4" r="1.5" />
              <circle cx="19" cy="16" r="1.5" />
              <circle cx="5" cy="16" r="1.5" />
              <path d="M12 5.5v3.5M14.6 13.5l3 1.7M9.4 13.5l-3 1.7" />
            </svg>
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-extrabold text-lg tracking-wide">SLM</span>
            <span className="text-[10px] font-bold tracking-widest text-sky-200/80 uppercase">
              {isAdmin ? "ADMIN" : "LAB"}
            </span>
          </div>
        </Link>

        {/* Scrollable Menu */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          <div className="space-y-1">
            {topItems.map(renderItem)}
            {canCreate && (
              <button
                type="button"
                onClick={handleNewCalc}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13.5px] font-semibold bg-emerald-500/20 border border-emerald-400/30 text-emerald-100 hover:bg-emerald-500/30 transition"
              >
                {Icon.plus}
                <span>Yangi hisoblash</span>
              </button>
            )}
          </div>

          {/* OPERATSIYALAR */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setOpenOps((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-1 text-[11px] font-bold tracking-wider uppercase text-sky-200/70 hover:text-white"
            >
              <span>OPERATSIYALAR</span>
              {Icon.chevron(openOps)}
            </button>
            {openOps && <div className="space-y-0.5 pt-1">{opsItems.map(renderItem)}</div>}
          </div>

          {/* KATALOG */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setOpenCat((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-1 text-[11px] font-bold tracking-wider uppercase text-sky-200/70 hover:text-white"
            >
              <span>KATALOG</span>
              {Icon.chevron(openCat)}
            </button>
            {openCat && <div className="space-y-0.5 pt-1">{catalogItems.map(renderItem)}</div>}
          </div>

          {/* TIZIM */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setOpenSys((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-1 text-[11px] font-bold tracking-wider uppercase text-sky-200/70 hover:text-white"
            >
              <span>TIZIM</span>
              {Icon.chevron(openSys)}
            </button>
            {openSys && <div className="space-y-0.5 pt-1">{sysItems.map(renderItem)}</div>}
          </div>
        </div>

        {/* Bottom logout */}
        <div className="p-3 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={logout}
            className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition"
          >
            Tizimdan chiqish
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top White Bar */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-5 h-[56px] flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="lg:hidden px-2.5 py-1 rounded-lg border border-slate-300 text-sm font-bold"
            >
              ☰
            </button>
            <span className="hidden sm:inline text-xs font-semibold text-slate-500">
              Noaniqlik &middot; Verifikatsiya &middot; Metrologiya platformasi
            </span>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="hidden md:inline text-xs font-mono text-slate-400">
              {nowText}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700">
              UZ — O‘zbekcha
            </span>
            {user && (
              <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
                <div className="w-8 h-8 rounded-full bg-[#0d3560] text-white text-xs font-bold flex items-center justify-center uppercase">
                  {user.fullName?.slice(0, 2) || "SL"}
                </div>
                <div className="hidden sm:block leading-tight">
                  <div className="text-xs font-bold text-slate-900 max-w-[160px] truncate">
                    {user.fullName}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500">{user.role}</div>
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
