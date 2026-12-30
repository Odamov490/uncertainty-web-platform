import React from "react";
import type { Role } from "../types/platform";

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Administrator",
  METROLOGIST: "Metrolog",
  REVIEWER: "Tekshiruvchi",
  ENGINEER: "Muhandis",
  EXECUTOR: "Ijrochi",
  VIEWER: "Kuzatuvchi",
};

export const canWriteRole = (role?: Role) => Boolean(role && role !== "VIEWER");
export const canReviewRole = (role?: Role) =>
  role === "ADMIN" || role === "METROLOGIST" || role === "REVIEWER";

const BADGES: Record<string, [string, string]> = {
  DRAFT: ["Qoralama", "bg-slate-100 text-slate-700 border-slate-300"],
  REVIEW: ["Tekshiruvda", "bg-amber-100 text-amber-900 border-amber-300"],
  APPROVED: ["Tasdiqlangan", "bg-emerald-100 text-emerald-900 border-emerald-300"],
  ARCHIVED: ["Arxiv", "bg-slate-200 text-slate-600 border-slate-300"],
  CANCELLED: ["Bekor qilingan", "bg-rose-100 text-rose-800 border-rose-300"],
  ACTIVE: ["Faol", "bg-emerald-100 text-emerald-900 border-emerald-300"],
  EXPIRED: ["Muddati o‘tgan", "bg-amber-100 text-amber-900 border-amber-300"],
  BLOCKED: ["Bloklangan", "bg-rose-100 text-rose-800 border-rose-300"],
  RETIRED: ["Hisobdan chiqarilgan", "bg-slate-200 text-slate-600 border-slate-300"],
  SUSPENDED: ["To‘xtatilgan", "bg-rose-100 text-rose-800 border-rose-300"],
  VERIFIED: ["Verifikatsiyalangan", "bg-emerald-100 text-emerald-900 border-emerald-300"],
  MUVOFIQ: ["Muvofiq", "bg-emerald-100 text-emerald-900 border-emerald-300"],
  NOMUVOFIQ: ["Nomuvofiq", "bg-rose-100 text-rose-800 border-rose-300"],
  MUVOFIQ_EMAS: ["Muvofiq emas", "bg-rose-100 text-rose-800 border-rose-300"],
  SHARTLI: ["Shartli", "bg-amber-100 text-amber-900 border-amber-300"],
  YAROQLI: ["Yaroqli", "bg-emerald-100 text-emerald-900 border-emerald-300"],
  YAROQSIZ: ["Yaroqsiz", "bg-rose-100 text-rose-800 border-rose-300"],
  QONIQARLI: ["Qoniqarli", "bg-emerald-100 text-emerald-900 border-emerald-300"],
  SHUBHALI: ["Shubhali", "bg-amber-100 text-amber-900 border-amber-300"],
  QONIQARSIZ: ["Qoniqarsiz", "bg-rose-100 text-rose-800 border-rose-300"],
};

export const labelOf = (code?: string | null) => (code && BADGES[code]?.[0]) || code || "—";

export function Badge({ code }: { code?: string | null }) {
  const style = (code && BADGES[code]?.[1]) || "bg-slate-100 text-slate-700 border-slate-300";
  return (
    <span className={`inline-block whitespace-nowrap px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${style}`}>
      {labelOf(code)}
    </span>
  );
}

export const inputClass =
  "w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/20 disabled:bg-slate-50";

export const btn = {
  primary:
    "inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#0d3560] text-white text-sm font-bold hover:bg-[#124678] disabled:opacity-60",
  ghost:
    "inline-flex items-center justify-center px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 disabled:opacity-60",
  success:
    "inline-flex items-center justify-center px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800 disabled:opacity-60",
  danger:
    "inline-flex items-center justify-center px-4 py-2 rounded-lg border border-rose-300 bg-white text-rose-800 text-sm font-semibold hover:bg-rose-50 disabled:opacity-60",
};

export function Field({
  label,
  hint,
  className = "",
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs font-semibold text-slate-600 mb-1">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-slate-500 mt-1">{hint}</span>}
    </label>
  );
}

export function Alert({ kind = "error", children }: { kind?: "error" | "ok" | "warn"; children?: React.ReactNode }) {
  if (!children) return null;
  const style = {
    error: "bg-rose-50 border-rose-200 text-rose-800",
    ok: "bg-emerald-50 border-emerald-200 text-emerald-900",
    warn: "bg-amber-50 border-amber-300 text-amber-900",
  }[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`px-4 py-2.5 rounded-lg border text-sm font-medium ${style}`}>
      {children}
    </div>
  );
}

export function Page({
  title,
  lead,
  actions,
  children,
}: {
  title: string;
  lead?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex items-start justify-between flex-wrap gap-3 no-print">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">{title}</h1>
          {lead && <p className="text-sm text-slate-500 mt-0.5 max-w-[70ch]">{lead}</p>}
        </div>
        {actions && <div className="flex gap-2 flex-wrap">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`bg-white border border-slate-200 rounded-xl p-5 ${className}`}>
      {title && <h2 className="font-bold text-sm text-slate-900 mb-3">{title}</h2>}
      {children}
    </section>
  );
}

export function DataTable({
  head,
  children,
  empty,
  isEmpty,
}: {
  head: string[];
  children: React.ReactNode;
  empty: string;
  isEmpty: boolean;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
      <table className="w-full text-sm border-collapse [&_td]:p-3 [&_th]:p-3">
        <thead>
          <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
            {head.map((h, i) => (
              <th key={i} className="font-semibold whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {isEmpty ? (
            <tr>
              <td colSpan={head.length} className="text-center text-slate-500 !py-10">{empty}</td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  );
}
