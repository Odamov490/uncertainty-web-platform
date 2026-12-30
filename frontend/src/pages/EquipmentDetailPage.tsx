import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { LabLetterhead, reportTable } from "../components/ReportSheet";
import { Alert, Badge, Card, DataTable, Page, btn, canWriteRole } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { getEquipmentApi } from "../services/api";

export function EquipmentDetailPage() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const [eq, setEq] = useState<any>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    getEquipmentApi(id).then(setEq).catch((e) => setError(e.message));
  }, [id]);
  if (!eq) return <Page title="Uskuna"><Alert>{error}</Alert></Page>;

  const day = (d?: string | null) => d?.slice(0, 10) || "—";
  const rows: Array<[string, React.ReactNode]> = [
    ["Holat", <Badge key="s" code={eq.status} />],
    ["Turi / modeli", eq.type || "—"],
    ["Ichki kod", eq.code || "—"],
    ["Seriya raqami", eq.serialNumber || "—"],
    ["Kattalik va diapazon", `${eq.param}: ${eq.range} ${eq.unit}`],
    ["Xatolik / noaniqlik", `${eq.error} ${eq.mode === "pct" ? "%" : eq.unit}`],
    ["Kalibrlash sertifikati", eq.certificateNo || "—"],
    ["Kalibrlangan", day(eq.calibratedAt)],
    ["Sertifikat amal qiladi", day(eq.validUntil)],
    ["Oxirgi ichki tekshiruv", day(eq.lastVerifiedAt)],
    ["Keyingi ichki tekshiruv", day(eq.nextVerificationDue)],
    ["Izoh", eq.notes || "—"],
  ];

  return (
    <Page
      title={eq.name}
      lead="Uskuna pasporti"
      actions={
        <>
          <Link to="/equipment" className={btn.ghost}>← Reestr</Link>
          <button type="button" onClick={() => window.print()} className={btn.ghost}>Chop etish</button>
          {canWriteRole(user?.role) && <Link to={`/verification/equipment/new?equipment=${eq.id}`} className={btn.primary}>Verifikatsiya qilish</Link>}
        </>
      }
    >
      <div className="hidden print:block space-y-2">
        <LabLetterhead />
        <h2 className="text-center font-extrabold">Uskuna pasporti: {eq.name}</h2>
      </div>
      <Card>
        <table className={`${reportTable} !text-sm`}>
          <tbody>
            {rows.map(([k, v]) => <tr key={k}><th className="text-left w-1/3">{k}</th><td>{v}</td></tr>)}
          </tbody>
        </table>
      </Card>
      <h2 className="font-bold">Verifikatsiya tarixi</h2>
      <DataTable head={["Raqam", "Sana", "Turi", "Xulosa", "Holat"]} empty="Hali verifikatsiya qilinmagan." isEmpty={!eq.verifications.length}>
        {eq.verifications.map((v: any) => (
          <tr key={v.id}>
            <td><Link to={`/verification/equipment/${v.id}`} className="font-mono font-bold text-sky-900 hover:underline">{v.number}</Link></td>
            <td>{v.date}</td>
            <td>{v.type === "COMPARISON" ? "Taqqoslash" : "Ko‘p nuqtali"}</td>
            <td><Badge code={v.conclusion} /></td>
            <td><Badge code={v.status} /></td>
          </tr>
        ))}
      </DataTable>
    </Page>
  );
}
