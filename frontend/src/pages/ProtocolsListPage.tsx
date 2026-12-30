import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { StatusBadge, labelOf } from "../components/status";
import { Button, Checkbox, DataTable, Page, Select } from "../components/ui/index";
import { useAuth, useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { date, num } from "../lib/format";
import { useApi } from "../lib/useApi";

const T = t.protocols;
export default function ProtocolsListPage() {
  const { user } = useAuth();
  const can = useCan();
  const { data, error, loading, reload } = useApi<any[]>("/protocols");
  const [params, setParams] = useSearchParams();
  const [mine, setMine] = useState(false);
  const status = params.get("status") ?? "";
  const rows = useMemo(() => data?.filter((p) => (!status || p.status === status) && (!mine || p.createdBy?.id === user?.id)) ?? null, [data, status, mine]);
  const add = can.write && <Button asChild variant="primary"><Link to="/protocols/new"><Plus className="h-4 w-4" />{t.nav.newCalc}</Link></Button>;
  const judged = (r: any) => r && (r.decision.normMin !== null || r.decision.normMax !== null);
  return (
    <Page title={T.title} lead={T.lead} actions={add}>
      <DataTable
        rows={rows} error={error} loading={loading} onRetry={reload} href={(p) => `/protocols/${p.id}`} exportName={T.title} empty={{ title: T.empty, hint: T.emptyHint, action: add }}
        toolbar={<><Select aria-label={t.common.status} className="w-auto" value={status} onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {}, { replace: true })} placeholder={`${t.common.status}: ${t.common.all.toLowerCase()}`} options={["DRAFT", "REVIEW", "APPROVED", "CANCELLED", "ARCHIVED"].map((s) => ({ value: s, label: labelOf(s) }))} /><Checkbox label={T.mine} checked={mine} onChange={(e) => setMine(e.target.checked)} /></>}
        columns={[
          { header: t.common.code, value: (p) => p.code, mono: true },
          { header: t.common.date, value: (p) => p.date, cell: (p) => date(p.date), mono: true },
          { header: t.calc.product, value: (p) => p.product, cell: (p) => <span className="font-medium">{p.product || "—"}</span> },
          { header: t.calc.method, value: (p) => p.methodStd, exportOnly: true },
          { header: T.result, value: (p) => (p.lastResult ? `${num(p.lastResult.y, p.lastResult.decimals)} ± ${num(p.lastResult.U, p.lastResult.decimals)} ${p.resultUnit}` : ""), mono: true },
          { header: T.decision, value: (p) => (judged(p.lastResult) ? labelOf(p.lastResult.decision.status) : ""), cell: (p) => (judged(p.lastResult) ? <StatusBadge code={p.lastResult.decision.status} /> : "—") },
          { header: T.author, value: (p) => p.createdBy?.fullName ?? "" },
          { header: t.common.status, value: (p) => labelOf(p.status), cell: (p) => <StatusBadge code={p.status} /> },
        ]}
      />
    </Page>
  );
}
