import React from "react";
import { useAuth } from "../context/AuthContext";
import { QrCodeBox } from "./QrCodeBox";

export const reportTable =
  "w-full border-collapse text-xs [&_td]:border [&_td]:border-slate-400 [&_td]:p-1.5 [&_th]:border [&_th]:border-slate-400 [&_th]:p-1.5 [&_th]:bg-slate-100 [&_th]:font-semibold";

export function LabLetterhead() {
  const { user } = useAuth();
  const lab = user?.laboratory;
  return (
    <div className="text-center">
      <div className="font-bold text-sm">{lab?.name}</div>
      {lab?.accreditationNo && <div className="text-[11px] text-slate-600">Akkreditatsiya № {lab.accreditationNo}</div>}
    </div>
  );
}

export function ReportSheet({
  title,
  basis,
  meta,
  performedBy,
  verifyToken,
  number,
  children,
}: {
  title: string;
  basis: string;
  meta: Array<[string, React.ReactNode]>;
  performedBy?: string;
  verifyToken?: string | null;
  number: string;
  children: React.ReactNode;
}) {
  return (
    <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5 max-w-[900px] mx-auto print:border-0 print:p-0 print:max-w-none">
      <LabLetterhead />
      <div className="border-y-2 border-slate-900 py-2 text-center">
        <h2 className="font-extrabold uppercase">{title}</h2>
        <p className="text-[11px] text-slate-600">{basis}</p>
      </div>
      <table className={reportTable}>
        <tbody>
          {meta.map(([k, v]) => (
            <tr key={k}>
              <th className="text-left w-1/3">{k}</th>
              <td>{v || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {children}
      <div className="flex items-end justify-between gap-6 pt-4 break-inside-avoid">
        <div className="flex-1 space-y-5 text-xs">
          <div className="flex justify-between gap-4 border-b border-dashed border-slate-500 pb-1">
            <span>Bajardi: {performedBy || "____________________"}</span>
            <span>Imzo: ______________</span>
          </div>
          <div className="flex justify-between gap-4 border-b border-dashed border-slate-500 pb-1">
            <span>Tasdiqladi: ____________________</span>
            <span>Imzo: ______________</span>
          </div>
        </div>
        <QrCodeBox token={verifyToken} size={88} label={number} />
      </div>
    </article>
  );
}
