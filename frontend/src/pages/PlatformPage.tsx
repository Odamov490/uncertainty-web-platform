import { useEffect, useState } from "react";
import { Alert, Badge, DataTable, Page, btn } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { listPlatformLaboratoriesApi, setLaboratoryStatusApi } from "../services/api";

export function PlatformPage() {
  const { user } = useAuth();
  const [labs, setLabs] = useState<any[]>([]);
  const [error, setError] = useState("");
  const load = () => listPlatformLaboratoriesApi().then(setLabs).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const toggle = async (lab: any) => {
    const next = lab.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    if (next === "SUSPENDED" && !window.confirm(`${lab.name} kabinetini to‘xtatasizmi? Xodimlari tizimga kira olmaydi.`)) return;
    try {
      await setLaboratoryStatusApi(lab.id, next);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <Page title="Barcha laboratoriyalar" lead="Bu yerda faqat umumiy sonlar ko‘rinadi. Laboratoriyalarning hujjatlari platforma administratoriga ochilmaydi.">
      <Alert>{error}</Alert>
      <DataTable head={["Kod", "Laboratoriya", "Akkreditatsiya", "Aloqa", "Xodim", "Uskuna", "Bayonnoma", "Ochilgan", "Holat", ""]} empty="Laboratoriya yo‘q." isEmpty={!labs.length}>
        {labs.map((l) => (
          <tr key={l.id}>
            <td className="font-mono font-bold">{l.code}</td>
            <td className="font-semibold">{l.name}</td>
            <td>{l.accreditationNo || "—"}</td>
            <td className="text-xs">{l.email || "—"}<br />{l.phone}</td>
            <td>{l._count.users}</td>
            <td>{l._count.equipment}</td>
            <td>{l._count.protocols}</td>
            <td className="whitespace-nowrap">{l.createdAt.slice(0, 10)}</td>
            <td><Badge code={l.status} /></td>
            <td>
              {l.id !== user?.laboratory.id && (
                <button type="button" onClick={() => toggle(l)} className={l.status === "ACTIVE" ? btn.danger : btn.ghost}>
                  {l.status === "ACTIVE" ? "To‘xtatish" : "Faollashtirish"}
                </button>
              )}
            </td>
          </tr>
        ))}
      </DataTable>
    </Page>
  );
}
