import { Pencil, Plus, Trash2 } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { isoDate, nowLocal, plain, toNumber } from "../lib/format";
import { useApi } from "../lib/useApi";
import { cn } from "../lib/cn";
import { Alert, Button, Checkbox, type Column, DataTable, Dialog, Field, Input, type Option, Page, Select, Textarea, ask } from "./ui/index";

export interface FormField {
  key: string;
  label: string;
  type?: "text" | "textarea" | "number" | "integer" | "date" | "datetime" | "select" | "checkbox" | "multi";
  options?: Option[];
  required?: boolean;
  hint?: string;
  wide?: boolean;
  initial?: string | boolean | string[];
  placeholder?: string;
  mono?: boolean;
  show?: (form: Record<string, any>) => boolean;
  lockedOnEdit?: boolean;
}

const localTime = (v: string) => {
  const d = new Date(v);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

function initialForm(fields: FormField[], row: any | null) {
  return Object.fromEntries(
    fields.map((f) => {
      const v = row?.[f.key];
      if (!row) return [f.key, f.initial ?? (f.type === "checkbox" ? false : f.type === "multi" ? [] : f.type === "datetime" ? nowLocal() : "")];
      if (f.type === "checkbox") return [f.key, Boolean(v)];
      if (f.type === "multi") return [f.key, v ?? []];
      if (f.type === "date") return [f.key, isoDate(v)];
      if (f.type === "datetime") return [f.key, v ? localTime(v) : ""];
      if (f.type === "number" || f.type === "integer") return [f.key, plain(v)];
      return [f.key, v ?? ""];
    })
  );
}

/** Dialog form built from a list of fields; numbers accept a decimal comma. */
export function FormDialog({ title, description, fields, row, onClose, onSave, saveLabel, extra }: {
  title: string; description?: string; fields: FormField[]; row?: any | null; onClose: () => void;
  onSave: (body: Record<string, any>) => Promise<void>; saveLabel?: string; extra?: (form: Record<string, any>, set: (key: string, v: any) => void) => React.ReactNode;
}) {
  const [form, setForm] = useState<Record<string, any>>(() => initialForm(fields, row ?? null));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key: string, v: any) => {
    setForm((f) => ({ ...f, [key]: v }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };
  const visible = fields.filter((f) => !f.show || f.show(form));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problems: Record<string, string> = {};
    const body: Record<string, any> = {};
    for (const f of visible) {
      const v = form[f.key];
      const blank = typeof v === "string" && !v.trim();
      if (f.required && (blank || (Array.isArray(v) && !v.length))) problems[f.key] = t.common.required;
      if (f.type === "number" || f.type === "integer") {
        const n = toNumber(v);
        if (!blank && (n === null || (f.type === "integer" && !Number.isInteger(n)))) problems[f.key] = t.common.notNumber;
        body[f.key] = blank ? null : n;
      } else if (f.type === "datetime") body[f.key] = blank ? "" : new Date(v).toISOString();
      else body[f.key] = v;
    }
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setBusy(true);
    setFailure("");
    try {
      await onSave(body);
      onClose();
    } catch (err: any) {
      setFailure(err.message);
    } finally {
      setBusy(false);
    }
  };

  const control = (f: FormField): React.ReactElement => {
    const common = { disabled: Boolean(row && f.lockedOnEdit), placeholder: f.placeholder };
    const change = (e: React.ChangeEvent<any>) => set(f.key, e.target.value);
    if (f.type === "textarea") return <Textarea {...common} value={form[f.key]} onChange={change} />;
    if (f.type === "select") return <Select {...common} value={form[f.key]} onChange={change} options={f.options} placeholder={f.required && f.initial ? undefined : t.common.choose} />;
    if (f.type === "date") return <Input {...common} type="date" value={form[f.key]} onChange={change} />;
    if (f.type === "datetime") return <Input {...common} type="datetime-local" value={form[f.key]} onChange={change} />;
    return <Input {...common} value={form[f.key]} onChange={change} inputMode={f.type === "number" ? "decimal" : f.type === "integer" ? "numeric" : undefined} className={cn((f.mono || f.type === "number" || f.type === "integer") && "font-mono")} />;
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <>
          <Button onClick={onClose}>{t.common.cancel}</Button>
          <Button variant="primary" type="submit" form="resource-form" loading={busy}>{saveLabel ?? t.common.save}</Button>
        </>
      }
    >
      <form id="resource-form" onSubmit={submit} noValidate className="grid gap-4 pb-2 md:grid-cols-2">
        {visible.map((f) =>
          f.type === "checkbox" ? (
            <Checkbox key={f.key} label={f.label} checked={form[f.key]} onChange={(e) => set(f.key, e.target.checked)} className="md:mt-6" />
          ) : f.type === "multi" ? (
            <fieldset key={f.key} className="md:col-span-2">
              <legend className="mb-1 text-sm font-medium">{f.label}</legend>
              <div className="scroll-thin max-h-48 overflow-y-auto rounded-lg border border-line px-3 py-1">
                {f.options?.length ? f.options.map((o) => (
                  <Checkbox key={o.value} className="flex w-full" label={o.label} checked={form[f.key].includes(o.value)} onChange={(e) => set(f.key, e.target.checked ? [...form[f.key], o.value] : form[f.key].filter((x: string) => x !== o.value))} />
                )) : <p className="py-2 text-sm text-muted">{t.common.nothingFound}</p>}
              </div>
              {f.hint && <p className="mt-1 text-xs text-muted">{f.hint}</p>}
            </fieldset>
          ) : (
            <Field key={f.key} label={f.label} hint={f.hint} required={f.required} error={errors[f.key]} className={f.wide || f.type === "textarea" ? "md:col-span-2" : undefined}>{control(f)}</Field>
          )
        )}
        {extra && <div className="md:col-span-2">{extra(form, set)}</div>}
        {failure && <Alert className="md:col-span-2">{failure}</Alert>}
      </form>
    </Dialog>
  );
}

interface ResourceProps<T extends { id: string }> {
  path: string;
  query?: string;
  columns: Column<T>[];
  fields: FormField[];
  texts: { add: string; editTitle: string; empty: string; emptyHint?: string };
  exportName?: string;
  can?: { create?: boolean; edit?: boolean; remove?: boolean };
  href?: (row: T) => string;
  toRow?: (row: T) => any;
  toBody?: (body: Record<string, any>) => Record<string, any>;
  rowActions?: (row: T, reload: () => void) => React.ReactNode;
  toolbar?: React.ReactNode;
  filter?: (row: T) => boolean;
  extra?: (form: Record<string, any>, set: (key: string, v: any) => void) => React.ReactNode;
  onLoaded?: (rows: T[] | null) => void;
}

/** Table with create, edit and delete for one registry. */
export function ResourceTable<T extends { id: string }>(p: ResourceProps<T> & { adding: boolean; setAdding: (v: boolean) => void }) {
  const { data, error, loading, reload } = useApi<T[]>(p.path + (p.query ?? ""));
  const [editing, setEditing] = useState<T | null>(null);
  const rows = useMemo(() => (data && p.filter ? data.filter(p.filter) : data), [data, p.filter]);
  useEffect(() => {
    p.onLoaded?.(data);
  }, [data]);
  const prepare = (b: Record<string, any>) => (p.toBody ? p.toBody(b) : b);
  const save = async (body: Record<string, any>) => {
    if (editing) await api.put(`${p.path}/${editing.id}`, prepare(body));
    else await api.post(p.path, prepare(body));
    toast.success(t.common.saved);
    reload();
  };
  const remove = async (row: T) => {
    if ((await ask({ title: t.common.deleteTitle, body: t.common.deleteBody, confirm: t.common.delete, danger: true })) === null) return;
    try {
      await api.del(`${p.path}/${row.id}`);
      toast.success(t.common.deleted);
      reload();
    } catch (err: any) {
      toast.error(err.message);
    }
  };
  const close = () => {
    p.setAdding(false);
    setEditing(null);
  };
  return (
    <>
      <DataTable
        rows={rows}
        columns={p.columns}
        loading={loading}
        error={error}
        onRetry={reload}
        href={p.href}
        toolbar={p.toolbar}
        exportName={p.exportName}
        empty={{ title: p.texts.empty, hint: p.texts.emptyHint, action: p.can?.create && <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => p.setAdding(true)}>{p.texts.add}</Button> }}
        actions={
          p.rowActions || p.can?.edit || p.can?.remove
            ? (row) => (
                <>
                  {p.rowActions?.(row, reload)}
                  {p.can?.edit && <Button variant="ghost" size="icon" aria-label={t.common.edit} onClick={() => setEditing(row)}><Pencil className="h-4 w-4" /></Button>}
                  {p.can?.remove && <Button variant="ghost" size="icon" aria-label={t.common.delete} onClick={() => remove(row)}><Trash2 className="h-4 w-4" /></Button>}
                </>
              )
            : undefined
        }
      />
      {(p.adding || editing) && (
        <FormDialog title={editing ? p.texts.editTitle : p.texts.add} fields={p.fields} row={editing && (p.toRow ? p.toRow(editing) : editing)} onClose={close} onSave={save} extra={p.extra} />
      )}
    </>
  );
}

export function ResourcePage<T extends { id: string }>({ title, lead, headerActions, children, ...p }: ResourceProps<T> & { title: string; lead?: string; headerActions?: React.ReactNode; children?: React.ReactNode }) {
  const [adding, setAdding] = useState(false);
  return (
    <Page
      title={title}
      lead={lead}
      actions={
        <>
          {headerActions}
          {p.can?.create && <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>{p.texts.add}</Button>}
        </>
      }
    >
      {children}
      <ResourceTable {...p} adding={adding} setAdding={setAdding} />
    </Page>
  );
}
