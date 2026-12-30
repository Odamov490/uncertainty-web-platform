import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Badge, DataTable, Page, btn, canWriteRole } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { listMeVerificationsApi } from "../services/api";

export function MethodVerificationsPage() {
  const { user } = useAuth();
  const [records, setRecords] = useState<any[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    listMeVerificationsApi().then(setRecords).catch((e) => setError(e.message));
  }, []);
  return (
    <Page
      title="Metod verifikatsiyasi"
      lead="Laboratoriya standart metodni talab etilgan aniqlikda bajara olishini tasdiqlash (ISO/IEC 17025, 7.2.1.5-band)"
      actions={canWriteRole(user?.role) && <Link to="/verification/method/new" className={btn.primary}>Yangi verifikatsiya</Link>}
    >
      <Alert>{error}</Alert>
      <DataTable head={["Raqam", "Sana", "Metod", "Ko‘rsatkich", "Xulosa", "Holat", "Bajardi"]} empty="Hali verifikatsiya yo‘q." isEmpty={!records.length}>
        {records.map((r) => (
          <tr key={r.id}>
            <td><Link to={`/verification/method/${r.id}`} className="font-mono font-bold text-sky-900 hover:underline">{r.number}</Link></td>
            <td className="whitespace-nowrap">{r.date}</td>
            <td className="font-semibold">{r.methodStandard || r.methodTemplate?.name || "—"}</td>
            <td>{[r.analyte, r.matrix].filter(Boolean).join(", ") || "—"}</td>
            <td><Badge code={r.conclusion} /></td>
            <td><Badge code={r.status} /></td>
            <td>{r.performedBy?.fullName || "—"}</td>
          </tr>
        ))}
      </DataTable>
    </Page>
  );
}
