import React, { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { EXECUTOR_CATEGORIES } from "@shared/index";
import { Logo } from "../components/shell/AppShell";
import { Alert, Button, Field, Input, Select } from "../components/ui/index";
import { useAuth } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { useApi } from "../lib/useApi";

const T = t.auth;

export default function LoginPage({ mode }: { mode: "login" | "register" }) {
  const { user, login, register } = useAuth();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const { data: options } = useApi<{ registration: boolean }>("/auth/options");
  const [f, setF] = useState<Record<string, string>>({ email: "", password: "", laboratoryName: "", laboratoryCode: "", accreditationNo: "", fullName: "", category: EXECUTOR_CATEGORIES[0] });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={from ?? "/dashboard"} replace />;

  const joining = mode === "register";
  const input = (key: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <Field label={label} hint={hint} required={props.required}><Input {...props} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} /></Field>
  );
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await (joining ? register(f) : login(f.email, f.password));
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <Link to="/" className="mb-8 self-start"><Logo /></Link>
      <h1 className="text-xl font-semibold tracking-tight">{joining ? T.registerTitle : T.welcome}</h1>
      {joining && <p className="mt-1 text-sm text-muted">{T.registerLead}</p>}
      {joining && options?.registration === false ? <Alert tone="info" className="mt-6">{T.closed}</Alert> : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          {joining && (
            <>
              {input("laboratoryName", T.labName, { required: true, minLength: 3, autoFocus: true })}
              {input("laboratoryCode", T.labCode, { required: true, maxLength: 8, className: "font-mono uppercase" }, T.labCodeHint)}
              {input("accreditationNo", T.accreditation)}
              {input("fullName", T.fullName, { required: true, autoComplete: "name" })}
              <Field label={T.position}><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} options={EXECUTOR_CATEGORIES.map((c) => ({ value: c, label: c }))} /></Field>
            </>
          )}
          {input("email", T.email, { type: "email", required: true, autoComplete: "username", autoFocus: !joining })}
          {input("password", T.password, { type: "password", required: true, minLength: joining ? 8 : 1, autoComplete: joining ? "new-password" : "current-password" }, joining ? T.passwordHint : undefined)}
          {error && <Alert>{error}</Alert>}
          <Button type="submit" variant="primary" className="w-full" loading={busy}>{joining ? T.register : T.login}</Button>
        </form>
      )}
      {(joining || options?.registration) && (
        <p className="mt-6 text-sm text-muted">{joining ? T.haveAccount : T.noAccount} <Link className="font-medium text-primary hover:underline" to={joining ? "/login" : "/register"}>{joining ? T.login : T.register}</Link></p>
      )}
    </main>
  );
}
