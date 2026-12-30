import React, { useState } from "react";
import { EXECUTOR_CATEGORIES } from "@shared/index";
import { useSave } from "../lib/useSave";
import { Button, Card, Facts, Field, Input, Page, Select } from "../components/ui/index";
import { useAuth } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";

const T = t.profile;
export default function ProfilePage() {
  const { user, refresh } = useAuth();
  const info = useSave();
  const pass = useSave();
  const [fullName, setName] = useState(user!.fullName);
  const [category, setCategory] = useState(user!.category);
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  return (
    <Page title={T.title}>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <Card title={T.info}>
          <form className="space-y-4" onSubmit={(e: React.FormEvent) => { e.preventDefault(); info.save(async () => { await api.patch("/auth/me", { fullName, category }); await refresh(); }); }}>
            <Facts items={[[t.auth.email, user!.email], [t.settings.role, t.roles[user!.role]]]} />
            <Field label={t.auth.fullName} required><Input value={fullName} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field>
            <Field label={t.auth.position}><Select value={category} onChange={(e) => setCategory(e.target.value)} options={[...new Set<string>([...EXECUTOR_CATEGORIES, category])].map((c) => ({ value: c, label: c }))} /></Field>
            <Button type="submit" variant="primary" loading={info.busy}>{t.common.save}</Button>
          </form>
        </Card>
        <Card title={T.password}>
          <form className="space-y-4" onSubmit={(e: React.FormEvent) => { e.preventDefault(); pass.save(async () => { await api.patch("/auth/me", { currentPassword, newPassword }); setCurrent(""); setNew(""); }, T.changed); }}>
            <Field label={T.current} required><Input type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} /></Field>
            <Field label={T.new} hint={t.auth.passwordHint} required><Input type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={(e) => setNew(e.target.value)} /></Field>
            <Button type="submit" variant="primary" loading={pass.busy} disabled={!currentPassword || newPassword.length < 8}>{T.password}</Button>
          </form>
        </Card>
      </div>
    </Page>
  );
}
