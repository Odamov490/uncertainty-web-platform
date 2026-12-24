import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FORMULA_PRESETS } from "@shared/index";
import { useAuth } from "../context/AuthContext";
import { uz } from "../i18n/uz";
import { createProtocolApi } from "../services/api";

const ROLE_COLORS: Record<string, string> = {
  ADMIN: "bg-rose-100 text-rose-800 border-rose-200",
  METROLOGIST: "bg-amber-100 text-amber-800 border-amber-200",
  REVIEWER: "bg-amber-100 text-amber-800 border-amber-200",
  EXECUTOR: "bg-sky-100 text-sky-800 border-sky-200",
  ENGINEER: "bg-sky-100 text-sky-800 border-sky-200",
  VIEWER: "bg-slate-100 text-slate-700 border-slate-200",
};

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const isAdmin = user?.role === "ADMIN";
  const canCreate = user?.role !== "VIEWER";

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

  const navLink = (to: string, label: string, exact = false) => {
    const active = exact ? location.pathname === to : location.pathname.startsWith(to);
    return (
      <Link
        to={to}
        onClick={() => setMenuOpen(false)}
        className={`block px-3 py-2 rounded-lg text-sm font-semibold transition ${
          active
            ? "bg-sky-600 text-white shadow-sm"
            : "text-slate-700 hover:bg-slate-100"
        }`}
      >
        {label}
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-40 bg-white border-b border-slate-300 px-4 py-2.5 flex items-center justify-between no-print">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="px-2.5 py-1 rounded border text-sm font-bold"
        >
          ☰
        </button>
        <Link to="/dashboard" className="font-extrabold text-sm text-slate-900">
          {uz.appName}
        </Link>
        <button type="button" onClick={logout} className="text-xs font-semibold text-rose-700">
          {uz.nav.logout}
        </button>
      </header>

      {/* Sidebar */}
      <aside
        className={`${
          menuOpen ? "block" : "hidden"
        } lg:flex lg:flex-col lg:w-60 lg:sticky lg:top-0 lg:h-screen bg-white border-r border-slate-300 p-4 justify-between shrink-0 z-30 no-print`}
      >
        <div className="space-y-4 overflow-y-auto">
          <Link to="/dashboard" className="hidden lg:block pb-3 border-b border-slate-200">
            <div className="font-extrabold text-sm text-slate-900 tracking-tight">
              {uz.appName}
            </div>
            <div className="text-[11px] text-slate-500">ISO/IEC 17025 &middot; GUM &middot; ILAC-G8</div>
          </Link>

          <nav className="space-y-1">
            {navLink("/dashboard", uz.nav.dashboard, true)}
            {canCreate && (
              <button
                type="button"
                onClick={handleNewCalc}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
              >
                + {uz.nav.newCalc}
              </button>
            )}
            {navLink("/protocols", uz.nav.protocols)}

            <div className="pt-3 pb-1 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {uz.nav.verification}
            </div>
            {navLink("/verification/equipment", uz.nav.eqVerification)}
            {navLink("/verification/method", uz.nav.meVerification)}
            {navLink("/verification/control-charts", uz.nav.controlCharts)}

            <div className="pt-3 pb-1 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Reestr
            </div>
            {navLink("/templates", uz.nav.templates)}
            {navLink("/equipment", uz.nav.equipment)}

            {isAdmin && (
              <>
                <div className="pt-3 pb-1 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Boshqaruv
                </div>
                {navLink("/users", uz.nav.users)}
                {navLink("/audit", uz.nav.audit)}
              </>
            )}
            {navLink("/settings", uz.nav.settings)}
          </nav>
        </div>

        {user && (
          <div className="pt-3 mt-4 border-t border-slate-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 truncate">{user.fullName}</div>
                <div className="text-[11px] text-slate-500 truncate">{user.category}</div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                  ROLE_COLORS[user.role] || ROLE_COLORS.VIEWER
                }`}
              >
                {user.role}
              </span>
            </div>
            <button
              type="button"
              onClick={logout}
              className="w-full py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-100"
            >
              {uz.nav.logout}
            </button>
          </div>
        )}
      </aside>

      <main className="flex-1 min-w-0">{children}</main>
    </div>
  );
}
