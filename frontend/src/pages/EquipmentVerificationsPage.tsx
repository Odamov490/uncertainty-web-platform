import { Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { StatusBadge, labelOf } from "../components/status";
import { Button, DataTable, Page } from "../components/ui/index";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { date } from "../lib/format";
import { useApi } from "../lib/useApi";

const T = t.verification;
export default function EquipmentVerificationsPage() {
  const can = useCan();
  const { data, error, loading, reload } = useApi<any[]>("/verifications/equipment");
  const add = can.write && <Button asChild variant="primary"><Link to="/verification/equipment/new"><Plus className="h-4 w-4" />{T.eqNew}</Link></Button>;
  return (
    <Page title={T.eqTitle} lead={T.eqLead} actions={add}>
      <DataTable
        rows={data} error={error} loading={loading} onRetry={reload} href={(v) => `/verification/equipment/${v.id}`} exportName={T.eqTitle} empty={{ title: T.eqEmpty, hint: T.eqEmptyHint, action: add }}
        columns={[
          { header: t.common.code, value: (v) => v.number, mono: true }, { header: t.common.date, value: (v) => v.date, cell: (v) => date(v.date), mono: true },
          { header: T.equipment, value: (v) => v.equipment.name, cell: (v) => <span className="font-medium">{v.equipment.name}</span> }, { header: t.equipment.code, value: (v) => v.equipment.code, exportOnly: true },
          { header: T.type, value: (v) => T.types[v.type] ?? v.type }, { header: T.performer, value: (v) => v.performedBy?.fullName ?? "" },
          { header: T.conclusion, value: (v) => labelOf(v.conclusion), cell: (v) => <StatusBadge code={v.conclusion} /> }, { header: t.common.status, value: (v) => labelOf(v.status), cell: (v) => <StatusBadge code={v.status} /> },
        ]}
      />
    </Page>
  );
}
