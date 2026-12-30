import QRCode from "qrcode";
import React, { useEffect, useState } from "react";
import type { DocumentKind, LaboratorySettings } from "@shared/index";
import { t } from "../i18n/uz";
import { date as showDate } from "../lib/format";
import { useApi } from "../lib/useApi";

export function Qr({ token, size = 84 }: { token: string; size?: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    QRCode.toDataURL(`${window.location.origin}/verify/${encodeURIComponent(token)}`, { width: size * 3, margin: 0 }).then(setSrc, () => setSrc(""));
  }, [token, size]);
  return src ? <img src={src} width={size} height={size} alt={t.form.verifyQr} /> : null;
}

const cell = "border border-black px-1.5 py-1 align-top";
/** Plain bordered table for printed documents. */
export function PTable({ head, rows, className = "" }: { head?: React.ReactNode[]; rows: React.ReactNode[][]; className?: string }) {
  return (
    <table className={`w-full border-collapse text-[9.5pt] ${className}`}>
      {head && <thead><tr>{head.map((h, i) => <th key={i} className={`${cell} text-left font-semibold`}>{h}</th>)}</tr></thead>}
      <tbody>{rows.map((r, i) => <tr key={i} className="break-inside-avoid">{r.map((c, j) => <td key={j} className={cell}>{c === "" || c === null || c === undefined ? "—" : c}</td>)}</tr>)}</tbody>
    </table>
  );
}
export const PSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mt-4"><h2 className="mb-1 break-after-avoid text-[10.5pt] font-bold">{title}</h2>{children}</section>
);

/** Official A4 form: laboratory header, configurable form code on every sheet, signatures and QR. */
export function PrintDocument({ kind, title, number, date, facts, children, signatures = [], token, draft }: {
  kind: DocumentKind; title: string; number?: string; date?: string; facts?: Array<[string, React.ReactNode]>; children?: React.ReactNode;
  signatures?: Array<{ role: string; name: string }>; token?: string | null; draft?: boolean;
}) {
  const { data: lab } = useApi("/laboratory");
  const { data: settings } = useApi<LaboratorySettings>("/settings");
  const form = settings?.documentForms?.[kind];
  const stamp = [form?.formCode && `${t.form.code}: ${form.formCode}`, form?.version && `${t.form.version}: ${form.version}`, form?.date && `${t.form.date}: ${form.date}`].filter(Boolean);
  return (
    <div className="hidden bg-white text-[10pt] leading-snug text-black print:block" lang="uz">
      <table className="w-full">
        <thead><tr><td className="pb-2 text-right text-[8pt]">{stamp.join(" · ")}</td></tr></thead>
        <tbody><tr><td>
          <header className="border-b-2 border-black pb-2 text-center">
            <div className="text-[11pt] font-bold">{lab?.name}</div>
            <div className="text-[8.5pt]">{[lab?.legalName, lab?.accreditationNo && `${t.form.accreditation} ${lab.accreditationNo}`, lab?.address, lab?.phone].filter(Boolean).join(", ")}</div>
          </header>
          <h1 className="mt-4 text-center text-[13pt] font-bold uppercase">{title}</h1>
          {(number || date) && <div className="text-center">{[number && `№ ${number}`, date && showDate(date)].filter(Boolean).join(", ")}</div>}
          {draft && <div className="mt-1 text-center font-bold">{t.form.notApproved}</div>}
          {facts && <PTable className="mt-3" rows={facts.map(([k, v]) => [<span key="k" className="font-semibold">{k}</span>, v])} />}
          {children}
          {(signatures.length > 0 || token) && (
            <footer className="mt-6 flex break-inside-avoid items-end justify-between gap-6">
              <table className="flex-1"><tbody>
                {signatures.map((s, i) => (
                  <tr key={i}><td className="py-2 pr-3">{s.role}</td><td className="w-40 border-b border-black" /><td className="py-2 pl-3">{s.name}</td></tr>
                ))}
              </tbody></table>
              {token && <div className="text-center text-[7.5pt]"><Qr token={token} /><div className="mt-1">{t.form.verifyQr}</div></div>}
            </footer>
          )}
        </td></tr></tbody>
        <tfoot><tr><td className="pt-3 text-[8pt]">{number ?? title}</td></tr></tfoot>
      </table>
    </div>
  );
}
