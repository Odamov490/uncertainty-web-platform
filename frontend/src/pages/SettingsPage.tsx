import { Pencil, Play, Plus, Printer, Trash2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { type ConfirmationType, DOCUMENT_KINDS, type DocumentKind, EXECUTOR_CATEGORIES, type LaboratorySettings } from "@shared/index";
import { CalcRule } from "../components/CalcRule";
import { PTable, PrintDocument } from "../components/PrintDocument";
import { FormDialog } from "../components/ResourcePage";
import { Alert, Badge, Button, Card, Checkbox, DataTable, EmptyState, Field, Input, Page, Select, SkeletonRows, Tabs } from "../components/ui/index";
import { useAuth, useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { dateTime, isoDate, plain, toNumber } from "../lib/format";
import { useSettings } from "../lib/lookups";
import { useApi } from "../lib/useApi";
import { useSave } from "../lib/useSave";

const T = t.settings;
const roles = ["ADMIN", "METROLOGIST", "EXECUTOR", "VIEWER"];

function LaboratoryTab() {
  const { data, error, reload } = useApi("/laboratory");
  const { refresh } = useAuth();
  const { busy, save } = useSave();
  const [f, setF] = useState<any>(null);
  useEffect(() => { if (data) setF({ ...data, accreditedUntil: isoDate(data.accreditedUntil) }); }, [data]);
  if (!f) return error ? <Alert>{error}</Alert> : <SkeletonRows />;
  const input = (key: string, label: string, type = "text") => <Field label={label}><Input type={type} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} /></Field>;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const body = Object.fromEntries(["name", "legalName", "accreditationNo", "accreditationBody", "accreditedUntil", "address", "phone", "email", "headName", "scope", "calcMode", "coverageMethod", "coverageDistribution", "coverageProbability"].map((k) => [k, f[k]]));
    save(async () => { await api.put("/laboratory", body); await Promise.all([refresh(), reload()]); });
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <Card title={`${T.laboratory} (${f.code})`}><div className="grid gap-4 md:grid-cols-2">
        {input("name", T.labName)}{input("legalName", T.legalName)}{input("accreditationNo", T.accreditationNo)}{input("accreditationBody", T.accreditationBody)}{input("accreditedUntil", T.accreditedUntil, "date")}{input("headName", T.head)}{input("address", T.address)}{input("phone", T.phone, "tel")}{input("email", T.email, "email")}{input("scope", T.scope)}
      </div></Card>
      <Card title={T.calc}><p className="mb-4 text-sm text-muted">{T.calcHint}</p><CalcRule value={f} onChange={(v) => setF({ ...f, ...v })} /></Card>
      <Button type="submit" variant="primary" loading={busy}>{t.common.save}</Button>
    </form>
  );
}

function UsersTab() {
  const { data, error, loading, reload } = useApi<any[]>("/auth/users");
  const [open, setOpen] = useState<any | null>(null);
  const isNew = open && !open.id;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3"><p className="max-w-[72ch] text-sm text-muted">{T.roleHint}</p><Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setOpen({})}>{T.addUser}</Button></div>
      <DataTable rows={data} error={error} loading={loading} onRetry={reload} empty={{ title: T.noUsers }}
        columns={[
          { header: t.auth.fullName, value: (u) => u.fullName, cell: (u) => <span className="font-medium">{u.fullName}</span> },
          { header: T.email, value: (u) => u.email }, { header: t.auth.position, value: (u) => u.category }, { header: T.role, value: (u) => t.roles[u.role] },
          { header: t.common.status, value: (u) => (u.isActive ? T.active : T.inactive), cell: (u) => <Badge tone={u.isActive ? "ok" : "neutral"}>{u.isActive ? T.active : T.inactive}</Badge> },
        ]}
        actions={(u) => <Button variant="ghost" size="icon" aria-label={t.common.edit} onClick={() => setOpen(u)}><Pencil className="h-4 w-4" /></Button>}
      />
      {open && (
        <FormDialog
          title={isNew ? T.addUser : T.editUser} row={isNew ? null : { ...open, password: "" }} onClose={() => setOpen(null)}
          fields={[
            { key: "fullName", label: t.auth.fullName, required: true },
            { key: "email", label: T.email, required: true, lockedOnEdit: true },
            { key: "category", label: t.auth.position, type: "select", required: true, initial: "Yetakchi mutaxassis", options: EXECUTOR_CATEGORIES.map((c) => ({ value: c, label: c })) },
            { key: "role", label: T.role, type: "select", required: true, initial: "EXECUTOR", options: [...roles, ...(open.role && !roles.includes(open.role) ? [open.role] : [])].map((r) => ({ value: r, label: t.roles[r] })) },
            { key: "password", label: isNew ? t.auth.password : T.newPassword, required: Boolean(isNew), hint: isNew ? t.auth.passwordHint : T.newPasswordHint },
            ...(isNew ? [] : [{ key: "isActive", label: T.active, type: "checkbox" as const }]),
          ]}
          onSave={async ({ password, email, ...b }) => {
            if (isNew) await api.post("/auth/users", { ...b, email, password });
            else await api.patch(`/auth/users/${open.id}`, { ...b, ...(password ? { password } : {}) });
            toast.success(t.common.saved);
            reload();
          }}
        />
      )}
    </div>
  );
}

function TypesTab() {
  const { data, setData } = useSettings();
  const { busy, save } = useSave();
  const [rows, setRows] = useState<Array<Omit<ConfirmationType, "intervalDays"> & { intervalDays: string }>>([]);
  useEffect(() => { if (data) setRows(data.confirmationTypes.map((x) => ({ ...x, intervalDays: String(x.intervalDays) }))); }, [data]);
  if (!data) return <SkeletonRows />;
  const edit = (i: number, patch: object) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <Card title={T.types}>
      <p className="mb-4 max-w-[72ch] text-sm text-muted">{T.typesLead}</p>
      <div className="space-y-3">
        {rows.map((r, i) => (
          <div key={i} className="grid items-end gap-3 rounded-lg border border-line p-3 md:grid-cols-[1.2fr_1.2fr_140px_auto_auto]">
            <Field label={T.typeName}><Input value={r.name} onChange={(e) => edit(i, { name: e.target.value })} /></Field>
            <Field label={T.typeCode}><Input className="font-mono" value={r.code} onChange={(e) => edit(i, { code: e.target.value.toUpperCase() })} /></Field>
            <Field label={T.interval}><Input className="font-mono" inputMode="numeric" value={r.intervalDays} onChange={(e) => edit(i, { intervalDays: e.target.value })} /></Field>
            <Checkbox className="md:min-h-[40px]" label={T.certificate} checked={r.requiresCertificate} onChange={(e) => edit(i, { requiresCertificate: e.target.checked })} />
            <Button size="icon" variant="ghost" aria-label={t.common.delete} onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button icon={<Plus className="h-4 w-4" />} onClick={() => setRows([...rows, { name: "", code: "", intervalDays: "365", requiresCertificate: true }])}>{T.addType}</Button>
        <Button variant="primary" loading={busy} onClick={() => save(async () => setData(await api.put("/settings/confirmationTypes", { value: rows.map((r) => ({ ...r, intervalDays: toNumber(r.intervalDays) ?? 0 })) })))}>{t.common.save}</Button>
      </div>
    </Card>
  );
}

function FormsTab() {
  const { data, setData } = useSettings();
  const { busy, save } = useSave();
  const [forms, setForms] = useState<LaboratorySettings["documentForms"]>({});
  useEffect(() => { if (data) setForms(data.documentForms); }, [data]);
  if (!data) return <SkeletonRows />;
  const blank = { formCode: "", version: "", date: "" };
  const edit = (k: DocumentKind, patch: object) => setForms({ ...forms, [k]: { ...blank, ...forms[k], ...patch } });
  return (
    <Card title={T.forms}>
      <p className="mb-4 max-w-[72ch] text-sm text-muted">{T.formsLead}</p>
      <div className="divide-y divide-line/60">
        {(Object.entries(DOCUMENT_KINDS) as Array<[DocumentKind, string]>).map(([k, label]) => (
          <div key={k} className="grid items-end gap-3 py-3 md:grid-cols-[1.5fr_1fr_120px_160px]">
            <div className="text-sm font-medium md:pb-2.5">{label}</div>
            <Field label={T.formCode}><Input className="font-mono" value={forms[k]?.formCode ?? ""} onChange={(e) => edit(k, { formCode: e.target.value })} /></Field>
            <Field label={T.formVersion}><Input className="font-mono" value={forms[k]?.version ?? ""} onChange={(e) => edit(k, { version: e.target.value })} /></Field>
            <Field label={T.formDate}><Input value={forms[k]?.date ?? ""} placeholder="01.01.2026" onChange={(e) => edit(k, { date: e.target.value })} /></Field>
          </div>
        ))}
      </div>
      <Button className="mt-4" variant="primary" loading={busy} onClick={() => save(async () => setData(await api.put("/settings/documentForms", { value: forms })))}>{t.common.save}</Button>
    </Card>
  );
}

function RemindersTab() {
  const { data, setData } = useSettings();
  const { busy, save } = useSave();
  const [days, setDays] = useState("");
  const [method, setMethod] = useState("");
  useEffect(() => { if (data) { setDays(data.reminderDays.join(", ")); setMethod(String(data.methodVerificationDays)); } }, [data]);
  if (!data) return <SkeletonRows />;
  return (
    <Card title={T.reminders}>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label={T.reminderDays} hint={T.reminderHint}><Input className="font-mono" value={days} onChange={(e) => setDays(e.target.value)} /></Field>
        <Field label={T.methodDays} hint={T.methodDaysHint}><Input className="font-mono" inputMode="numeric" value={method} onChange={(e) => setMethod(e.target.value)} /></Field>
      </div>
      <Button className="mt-4" variant="primary" loading={busy} onClick={() => save(async () => {
        await api.put("/settings/reminderDays", { value: days.split(/[\s,;]+/).filter(Boolean).map(Number) });
        setData(await api.put("/settings/methodVerificationDays", { value: toNumber(method) ?? 0 }));
      })}>{t.common.save}</Button>
    </Card>
  );
}

function ValidationTab() {
  const { data, error, reload } = useApi("/validation");
  const { busy, save } = useSave();
  if (!data) return error ? <Alert>{error}</Alert> : <SkeletonRows />;
  const last = data.records[0];
  const show = (v: number | string) => (typeof v === "number" ? plain(Number(v.toPrecision(10))) : v);
  const rows = (last?.result ?? []).map((r: any, i: number) => ({ ...r, id: String(i) }));
  const diff = (r: any) => (r.diff === null ? "—" : r.diff === 0 ? "0" : r.diff.toExponential(1).replace(".", ","));
  return (
    <>
      <div className="space-y-4 print:hidden">
        <Card title={T.validation} actions={<><Button variant="primary" icon={<Play className="h-4 w-4" />} loading={busy} onClick={() => save(async () => { await api.post("/validation/run"); await reload(); })}>{T.run}</Button>{last && <Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>{t.common.print}</Button>}</>}>
          <p className="max-w-[72ch] text-sm text-muted">{T.validationLead}</p>
          <p className="mt-2 text-sm">{T.validVersion}: <span className="font-mono">{data.appVersion}</span></p>
          {last && <Alert className="mt-4" tone={last.failed ? "bad" : last.outdated ? "warn" : "ok"} title={last.outdated ? T.outdated : `${T.passed}: ${last.passed} / ${last.total}`}>{last.outdated ? T.outdatedHint : `${dateTime(last.createdAt)}, ${last.runBy ?? ""}`}</Alert>}
        </Card>
        {last ? (
          <DataTable rows={rows} pageSize={100} empty={{ title: T.neverRun }} columns={[
            { header: T.test, value: (r: any) => `${r.group}: ${r.name}`, cell: (r: any) => <><span className="block text-xs font-normal text-muted">{r.group}</span>{r.name}</> },
            { header: T.expected, value: (r: any) => show(r.expected), mono: true, align: "right" }, { header: T.actual, value: (r: any) => show(r.actual), mono: true, align: "right" },
            { header: T.diff, value: diff, mono: true, align: "right" }, { header: t.common.status, value: (r: any) => (r.passed ? T.passed : T.failed), cell: (r: any) => <Badge tone={r.passed ? "ok" : "bad"}>{r.passed ? T.passed : T.failed}</Badge> },
          ]} />
        ) : <EmptyState title={T.neverRun} />}
        {data.records.length > 1 && <Card title={T.history}><ul className="divide-y divide-line/60">{data.records.slice(1).map((r: any) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span>{dateTime(r.createdAt)}, {r.runBy}</span><span className="font-mono text-xs text-muted">{r.appVersion}</span><Badge tone={r.failed ? "bad" : r.outdated ? "warn" : "ok"}>{r.passed} / {r.total}{r.outdated && `, ${T.outdated.toLowerCase()}`}</Badge></li>)}</ul></Card>}
      </div>
      {last && (
        <PrintDocument kind="SOFTWARE_VALIDATION" title={DOCUMENT_KINDS.SOFTWARE_VALIDATION} date={isoDate(last.createdAt)} facts={[[T.validVersion, last.appVersion], [T.passed, `${last.passed} / ${last.total}`], [T.failed, String(last.failed)]]} signatures={[{ role: T.runBy, name: last.runBy ?? "" }]}>
          <PTable className="mt-3" head={[T.test, T.expected, T.actual, T.diff, t.common.status]} rows={rows.map((r: any) => [`${r.group}: ${r.name}`, show(r.expected), show(r.actual), diff(r), r.passed ? T.passed : T.failed])} />
        </PrintDocument>
      )}
    </>
  );
}

const AuditTab = React.lazy(() => import("./AuditPage").then((m) => ({ default: m.AuditPage })));

export default function SettingsPage() {
  const { tab } = useParams();
  const navigate = useNavigate();
  const can = useCan();
  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 md:px-6 print:max-w-none print:p-0">
      <h1 className="mb-4 text-xl font-semibold tracking-tight print:hidden">{T.title}</h1>
      <div className="[&_[role=tablist]]:print:hidden">
        <Tabs value={tab ?? (can.admin ? "laboratory" : "validation")} onChange={(v) => navigate(`/settings/${v}`)} tabs={[
          { value: "laboratory", label: T.laboratory, hidden: !can.admin, content: <LaboratoryTab /> },
          { value: "users", label: T.users, hidden: !can.admin, content: <UsersTab /> },
          { value: "types", label: T.types, hidden: !can.admin, content: <TypesTab /> },
          { value: "forms", label: T.forms, hidden: !can.admin, content: <FormsTab /> },
          { value: "reminders", label: T.reminders, hidden: !can.admin, content: <RemindersTab /> },
          { value: "validation", label: T.validation, content: <ValidationTab /> },
          { value: "audit", label: T.audit, hidden: !can.admin, content: <React.Suspense fallback={<SkeletonRows />}><AuditTab /></React.Suspense> },
        ]} />
      </div>
    </div>
  );
}
