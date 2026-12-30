import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Badge, Card, Page, btn, canWriteRole } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { getDashboardApi } from "../services/api";

function DocList({ title, to, empty, children }: { title: string; to: string; empty: string; children: React.ReactNode[] }) {
  return (
    <Card>
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-bold text-sm">{title}</h2>
        <Link to={to} className="text-xs font-semibold text-sky-800 hover:underline">Barchasi</Link>
      </div>
      {children.length ? <ul className="divide-y divide-slate-100">{children}</ul> : <p className="text-sm text-slate-500 py-3">{empty}</p>}
    </Card>
  );
}

function DocRow({ to, title, note, badge }: { to: string; title: string; note: string; badge: string }) {
  return (
    <li className="py-2.5 flex items-center justify-between gap-3 text-sm">
      <div className="min-w-0">
        <Link to={to} className="font-semibold text-sky-900 hover:underline">{title}</Link>
        <div className="text-xs text-slate-500 truncate">{note}</div>
      </div>
      <Badge code={badge} />
    </li>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getDashboardApi().then(setData).catch((err: any) => setError(err?.message || "Yuklashda xato"));
  }, []);

  const c = data?.counts;
  const tiles: Array<[string, number, string, boolean?]> = c
    ? [
        ["Tasdiqlash kutayotgan bayonnomalar", c.pendingProtocols, "/protocols"],
        ["Tasdiqlash kutayotgan metod verifikatsiyalari", c.pendingMeVer, "/verification/method"],
        ["Tasdiqlash kutayotgan qurilma verifikatsiyalari", c.pendingEqVer, "/verification/equipment"],
        ["Muddati 30 kun ichida tugaydigan yoki o‘tgan uskunalar", c.expiringEquipment, "/equipment"],
        ["Bloklangan uskunalar", c.blockedEquipment, "/equipment", c.blockedEquipment > 0],
      ]
    : [];
  const write = canWriteRole(user?.role);
  const isNew = c && c.totalProtocols === 0 && c.totalEquipment === 0;

  return (
    <Page
      title={`Salom, ${user?.fullName}`}
      lead={user?.laboratory.name}
      actions={write && <Link to="/protocols/new" className={btn.primary}>Yangi hisoblash</Link>}
    >
      <Alert>{error}</Alert>
      {isNew && write && (
        <Card title="Kabinetni sozlash">
          <ol className="list-decimal pl-5 space-y-1.5 text-sm">
            <li><Link to="/laboratory" className="font-semibold text-sky-800 underline">Laboratoriya rekvizitlarini kiriting</Link> — ular bosma hujjatlarda chiqadi.</li>
            <li><Link to="/equipment" className="font-semibold text-sky-800 underline">Uskunalarni reestrga qo‘shing</Link> — sertifikat va amal qilish muddati bilan.</li>
            {user?.role === "ADMIN" && <li><Link to="/users" className="font-semibold text-sky-800 underline">Xodimlarni qo‘shing</Link> va ularga rol bering.</li>}
            <li><Link to="/protocols/new" className="font-semibold text-sky-800 underline">Birinchi hisobni oching</Link>.</li>
          </ol>
        </Card>
      )}
      {c && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
          {tiles.map(([label, n, to, alert]) => (
            <Link key={label} to={to} className="bg-white p-4 hover:bg-slate-50">
              <div className={`text-2xl font-extrabold ${alert ? "text-rose-700" : ""}`}>{n}</div>
              <div className="text-xs text-slate-600 mt-1">{label}</div>
            </Link>
          ))}
        </div>
      )}
      {data && (
        <div className="grid lg:grid-cols-2 gap-5 items-start">
          <DocList title="Oxirgi bayonnomalar" to="/protocols" empty="Hali bayonnoma yo‘q.">
            {data.recentProtocols.map((p: any) => (
              <DocRow key={p.id} to={`/protocols/${p.id}`} title={p.code} note={`${p.date}, ${p.product || "mahsulot kiritilmagan"}`} badge={p.status} />
            ))}
          </DocList>
          <DocList title="E’tibor talab qiladigan uskunalar" to="/equipment" empty="Bloklangan yoki muddati yaqin uskuna yo‘q.">
            {[...data.blockedEquipment, ...data.expiringEquipment].map((e: any) => {
              const due = [e.validUntil, e.nextVerificationDue].filter(Boolean).sort()[0]?.slice(0, 10);
              const overdue = due && due < new Date().toISOString().slice(0, 10);
              return <DocRow key={e.id} to={`/equipment/${e.id}`} title={e.name} note={due ? `Muddat: ${due}` : e.serialNumber} badge={e.status === "ACTIVE" && overdue ? "EXPIRED" : e.status} />;
            })}
          </DocList>
          <DocList title="Metod verifikatsiyalari" to="/verification/method" empty="Hali metod verifikatsiyasi yo‘q.">
            {data.recentMeVer.map((v: any) => (
              <DocRow key={v.id} to={`/verification/method/${v.id}`} title={v.methodStandard || v.number} note={`${v.number}, ${v.date}`} badge={v.conclusion} />
            ))}
          </DocList>
          <DocList title="Qurilma verifikatsiyalari" to="/verification/equipment" empty="Hali qurilma verifikatsiyasi yo‘q.">
            {data.recentEqVer.map((v: any) => (
              <DocRow key={v.id} to={`/verification/equipment/${v.id}`} title={v.equipment?.name} note={`${v.number}, ${v.date}`} badge={v.conclusion} />
            ))}
          </DocList>
        </div>
      )}
    </Page>
  );
}
