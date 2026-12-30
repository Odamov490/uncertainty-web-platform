import React, { useState } from "react";
import { EXECUTOR_CATEGORIES } from "@shared/index";
import { Alert, Card, Field, Page, ROLE_LABEL, btn, inputClass } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { updateMeApi } from "../services/api";

export function SettingsPage() {
  const { user, refresh } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || "");
  const [category, setCategory] = useState(user?.category || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const save = async (payload: Parameters<typeof updateMeApi>[0], text: string) => {
    setStatus(null);
    try {
      await updateMeApi(payload);
      await refresh();
      setStatus({ kind: "ok", text });
      return true;
    } catch (err: any) {
      setStatus({ kind: "error", text: err.message });
      return false;
    }
  };

  return (
    <Page title="Mening profilim" lead={`${user?.email} — ${user ? ROLE_LABEL[user.role] : ""}`}>
      {status && <Alert kind={status.kind}>{status.text}</Alert>}
      <div className="grid md:grid-cols-2 gap-5 items-start">
        <Card title="Shaxsiy ma’lumotlar">
          <form className="space-y-4" onSubmit={(e: React.FormEvent) => { e.preventDefault(); save({ fullName, category }, "Profil saqlandi"); }}>
            <Field label="Ism-familiya"><input required minLength={2} value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} /></Field>
            <Field label="Lavozim">
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
                {EXECUTOR_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <button type="submit" className={btn.primary}>Saqlash</button>
          </form>
        </Card>
        <Card title="Parolni almashtirish">
          <form
            className="space-y-4"
            onSubmit={async (e: React.FormEvent) => {
              e.preventDefault();
              if (await save({ currentPassword, newPassword }, "Parol almashtirildi")) {
                setCurrentPassword("");
                setNewPassword("");
              }
            }}
          >
            <Field label="Joriy parol"><input type="password" required autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={inputClass} /></Field>
            <Field label="Yangi parol" hint="Kamida 8 belgi"><input type="password" required minLength={8} autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputClass} /></Field>
            <button type="submit" className={btn.primary}>Almashtirish</button>
          </form>
        </Card>
      </div>
    </Page>
  );
}
