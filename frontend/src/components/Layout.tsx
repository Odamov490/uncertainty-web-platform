import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const ROLE_COLORS: Record<string, string> = {
  ADMIN: "bg-rose-100 text-rose-800 border-rose-200",
  REVIEWER: "bg-amber-100 text-amber-800 border-amber-200",
  ENGINEER: "bg-sky-100 text-sky-800 border-sky-200",
  VIEWER: "bg-slate-100 text-slate-700 border-slate-200",
};

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();

  const navLink = (to: string, label: string) => {
    const active = location.pathname.startsWith(to);
    return (
      <Link
        to={to}
        className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition ${
          active
            ? "bg-sky-600 text-white"
            : "text-slate-700 hover:bg-slate-100"
        }`}
      >
        {label}
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-300 no-print">
        <div className="max-w-[1400px] mx-auto px-5 py-2.5 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-6 flex-wrap">
            <Link to="/protocols" className="font-extrabold text-sm text-slate-900 tracking-tight">
              Noaniqlik SLM Platformasi
            </Link>
            <nav className="flex items-center gap-1.5">
              {navLink("/protocols", "Bayonnomalar")}
              {navLink("/equipment", "Uskunalar")}
              {navLink("/templates", "Shablonlar")}
            </nav>
          </div>
          {user && (
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="text-right leading-tight">
                <div className="text-xs font-bold text-slate-900">{user.fullName}</div>
                <div className="text-[11px] text-slate-500">{user.category}</div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                  ROLE_COLORS[user.role] || ROLE_COLORS.VIEWER
                }`}
              >
                {user.role}
              </span>
              <button
                type="button"
                onClick={logout}
                className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-100"
              >
                Chiqish
              </button>
            </div>
          )}
        </div>
      </header>
      <div>{children}</div>
    </div>
  );
}
