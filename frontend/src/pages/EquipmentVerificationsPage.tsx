import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Badge, DataTable, Page, btn, canWriteRole } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { listEqVerificationsApi } from "../services/api";

export function EquipmentVerificationsPage() {
  const { user } = useAuth();
  const [records, setRecords] = useState<any[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    listEqVerificationsApi().then(setRecords).catch((e) => setError(e.message));
  }, []);
  return (
    <Page
      title="Qurilma verifikatsiyasi"
      lead="Ko‘p nuqtali tekshiruv va etalon bilan taqqoslash"
      actions={canWriteRole(user?.role) && <Link to="/verification/equipment/new" className={btn.primary}>Yangi verifikatsiya</Link>}
    >
      <Alert>{error}</Alert>
      <DataTable head={["Raqam", "Sana", "Uskuna", "Turi", "Xulosa", "Holat", "Bajardi"]} empty="Hali verifikatsiya yo‘q." isEmpty={!records.length}>
        {records.map((r) => (
          <tr key={r.id}>
            <td><Link to={`/verification/equipment/${r.id}`} className="font-mono font-bold text-sky-900 hover:underline">{r.number}</Link></td>
            <td className="whitespace-nowrap">{r.date}</td>
            <td className="font-semibold">{r.equipment?.name} <span className="text-xs text-slate-500 font-mono">{r.equipment?.serialNumber}</span></td>
            <td>{r.type === "COMPARISON" ? "Taqqoslash" : "Ko‘p nuqtali"}</td>
            <td><Badge code={r.conclusion} /></td>
            <td><Badge code={r.status} /></td>
            <td>{r.performedBy?.fullName || "—"}</td>
          </tr>
        ))}
      </DataTable>
    </Page>
  );
}
