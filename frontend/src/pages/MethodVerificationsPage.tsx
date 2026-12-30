import { Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { StatusBadge, labelOf } from "../components/status";
import { Button, DataTable, Page } from "../components/ui/index";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { date } from "../lib/format";
import { useApi } from "../lib/useApi";

const T = t.verification;
export default function MethodVerificationsPage() {
  const can = useCan();
  const { data, error, loading, reload } = useApi<any[]>("/verifications/method");
  const add = can.write && <Button asChild variant="primary"><Link to="/verification/method/new"><Plus className="h-4 w-4" />{T.meNew}</Link></Button>;
  return (
    <Page title={T.meTitle} lead={T.meLead} actions={add}>
      <DataTable
        rows={data} error={error} loading={loading} onRetry={reload} href={(v) => `/verification/method/${v.id}`} exportName={T.meTitle} empty={{ title: T.meEmpty, hint: T.meEmptyHint, action: add }}
        columns={[
          { header: t.common.code, value: (v) => v.number, mono: true }, { header: t.common.date, value: (v) => v.date, cell: (v) => date(v.date), mono: true },
          { header: T.method, value: (v) => v.methodTemplate?.name || v.methodStandard, cell: (v) => <span className="font-medium">{v.methodTemplate?.name || v.methodStandard}</span> }, { header: T.methodStandard, value: (v) => v.methodStandard, exportOnly: true },
          { header: T.analyte, value: (v) => v.analyte }, { header: T.performer, value: (v) => v.performedBy?.fullName ?? "" },
          { header: T.conclusion, value: (v) => labelOf(v.conclusion), cell: (v) => <StatusBadge code={v.conclusion} /> }, { header: t.common.status, value: (v) => labelOf(v.status), cell: (v) => <StatusBadge code={v.status} /> },
        ]}
      />
    </Page>
  );
}
