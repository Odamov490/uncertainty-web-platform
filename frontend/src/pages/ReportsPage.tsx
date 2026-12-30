import { Printer } from "lucide-react";
import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { PTable, PrintDocument } from "../components/PrintDocument";
import { StatusBadge, labelOf } from "../components/status";
import { Button, type Column, DataTable, Field, Page, Select } from "../components/ui/index";
import { useAuth } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { date, isoDate, today } from "../lib/format";
import { useApi } from "../lib/useApi";
import { nearestDue } from "./EquipmentPage";
import { caseColumns } from "./NonconformitiesPage";
import { isCovered, scopeColumns } from "./ScopePage";

const T = t.reports;
const E = t.equipment;
const status = (value: (r: any) => string): Column<any> => ({ header: t.common.status, value: (r) => labelOf(value(r)), cell: (r) => <StatusBadge code={value(r)} /> });
const day = (header: string, value: (r: any) => string | null): Column<any> => ({ header, value: (r) => isoDate(value(r)), cell: (r) => date(value(r)) || "—", mono: true });
interface Report { paths: string[]; yearly?: boolean; rows: (data: any[][], year: string) => any[]; columns: Column<any>[]; link?: (r: any) => string; summary?: (rows: any[]) => string }

const REPORTS: Record<string, Report> = {
  equipment: {
    paths: ["/equipment"], rows: ([e]) => e, link: (e) => `/equipment/${e.id}`,
    columns: [{ header: E.code, value: (e) => e.code, mono: true }, { header: E.name, value: (e) => e.name }, { header: E.serial, value: (e) => e.serialNumber, mono: true }, { header: E.range, value: (e) => [e.range, e.unit].filter(Boolean).join(" ") }, { header: E.location, value: (e) => e.location?.name ?? "" }, { header: E.certificate, value: (e) => e.certificateNo, mono: true }, day(E.validUntil, (e) => e.validUntil), day(E.nextVerification, (e) => e.nextVerificationDue), status((e) => e.status)],
  },
  plan: {
    paths: ["/calendar?year="], yearly: true, rows: ([e]) => e.map((x, i) => ({ ...x, id: `${i}` })), link: (e) => e.link,
    columns: [day(t.common.date, (e) => e.date), { header: T.kind, value: (e) => e.kind }, { header: T.object, value: (e) => e.title }, status((e) => e.state)],
  },
  verifications: {
    paths: ["/verifications/equipment", "/verifications/method"], yearly: true,
    rows: ([e, m], year) => [...e.map((v) => ({ ...v, kind: "equipment", object: v.equipment.name })), ...m.map((v) => ({ ...v, kind: "method", object: v.methodTemplate?.name || v.methodStandard }))].filter((v) => v.date.startsWith(year)).sort((a, b) => a.date.localeCompare(b.date)),
    link: (v) => `/verification/${v.kind}/${v.id}`,
    columns: [{ header: t.common.code, value: (v) => v.number, mono: true }, day(t.common.date, (v) => v.date), { header: T.kind, value: (v) => (v.kind === "equipment" ? t.nav.eqVerification : t.nav.meVerification) }, { header: T.object, value: (v) => v.object }, { header: t.verification.performer, value: (v) => v.performedBy?.fullName ?? "" }, { header: t.verification.conclusion, value: (v) => labelOf(v.conclusion), cell: (v) => <StatusBadge code={v.conclusion} /> }, status((v) => v.status)],
  },
  cases: { paths: ["/nonconformities"], yearly: true, rows: ([c], year) => c.filter((x) => String(x.openedAt).startsWith(year)), columns: caseColumns, link: (c) => `/nonconformities/${c.id}` },
  scope: { paths: ["/scope-items"], rows: ([s]) => s, columns: scopeColumns, summary: (r) => (r.length ? `${t.scope.coverage}: ${Math.round((r.filter(isCovered).length / r.length) * 100)} % (${r.filter(isCovered).length} / ${r.length})` : "") },
  due: {
    paths: ["/equipment", "/reference-materials"],
    rows: ([e, m]) => [
      ...e.filter((x) => x.status !== "RETIRED" && x.status !== "BLOCKED" && x.status !== "ACTIVE").map((x) => ({ id: x.id, kind: t.nav.equipment, title: [x.code, x.name].filter(Boolean).join(" · "), due: nearestDue(x), state: x.status, link: `/equipment/${x.id}` })),
      ...m.filter((x) => x.status !== "DEPLETED" && x.dueState !== "ACTIVE").map((x) => ({ id: x.id, kind: t.nav.materials, title: x.name, due: x.validUntil, state: x.dueState, link: "/reference-materials" })),
    ].sort((a, b) => String(a.due).localeCompare(String(b.due))),
    link: (r) => r.link, columns: [day(t.common.date, (r) => r.due), { header: T.kind, value: (r) => r.kind }, { header: T.object, value: (r) => r.title }, status((r) => r.state)],
  },
};

export default function ReportsPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const key = (params.get("type") ?? "") in REPORTS ? params.get("type")! : "equipment";
  const thisYear = Number(today().slice(0, 4));
  const year = params.get("year") ?? String(thisYear);
  const report = REPORTS[key];
  const path = (i: number) => (report.paths[i] ? report.paths[i] + (report.paths[i].endsWith("year=") ? year : "") : null);
  const [a, b] = [useApi<any[]>(path(0)), useApi<any[]>(path(1))];
  const ready = a.data && (!report.paths[1] || b.data);
  const rows = useMemo(() => {
    // For one render after a change of report the old data may still be here.
    try { return ready ? report.rows([a.data!, b.data ?? []], year) : null; } catch { return null; }
  }, [a.data, b.data, key, year]);
  const set = (patch: Record<string, string>) => setParams({ type: key, year, ...patch }, { replace: true });
  const title = `${T.names[key]}${report.yearly ? `, ${year}` : ""}`;
  const summary = rows ? report.summary?.(rows) : "";
  // Numeric dates on paper, ISO dates in Excel.
  const print = (c: Column<any>, r: any) => { const v = c.value(r); return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? date(v) : v; };
  return (
    <>
      <Page title={T.title} lead={T.lead} actions={<Button variant="primary" icon={<Printer className="h-4 w-4" />} disabled={!rows?.length} onClick={() => window.print()}>{t.common.print}</Button>}>
        <div className="grid gap-4 sm:grid-cols-[minmax(240px,420px)_140px]">
          <Field label={T.choose}><Select value={key} onChange={(e) => set({ type: e.target.value })} options={Object.entries(T.names).map(([value, label]) => ({ value, label }))} /></Field>
          {report.yearly && <Field label={T.year}><Select value={year} onChange={(e) => set({ year: e.target.value })} options={Array.from({ length: 7 }, (_, i) => String(thisYear + 1 - i)).map((y) => ({ value: y, label: y }))} /></Field>}
        </div>
        {summary && <p className="text-sm font-medium">{summary}</p>}
        <DataTable key={key} rows={rows} loading={a.loading || b.loading} error={a.error || b.error} onRetry={() => { a.reload(); b.reload(); }} columns={report.columns} href={report.link} exportName={title} empty={{ title: T.empty }} />
      </Page>
      <PrintDocument kind="REPORT" title={title} date={today()} facts={[[T.rows, String(rows?.length ?? 0)], ...(summary ? [[t.scope.coverage, summary.split(": ")[1]] as [string, string]] : [])]} signatures={[{ role: user?.category ?? "", name: user?.fullName ?? "" }]}>
        <PTable className="mt-3" head={["№", ...report.columns.map((c) => c.header)]} rows={(rows ?? []).map((r, i) => [i + 1, ...report.columns.map((c) => print(c, r))])} />
      </PrintDocument>
    </>
  );
}
