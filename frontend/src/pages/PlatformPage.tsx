import { toast } from "sonner";
import { StatusBadge, labelOf } from "../components/status";
import { Button, DataTable, Page, ask } from "../components/ui/index";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { date, isoDate } from "../lib/format";
import { useApi } from "../lib/useApi";

const T = t.platform;
export default function PlatformPage() {
  const { data, error, loading, reload } = useApi<any[]>("/platform/laboratories");
  const change = async (l: any) => {
    const stop = l.status === "ACTIVE";
    if (stop && (await ask({ title: `${T.suspend}: ${l.name}?`, body: T.suspendBody, confirm: T.suspend, danger: true })) === null) return;
    await api.patch(`/platform/laboratories/${l.id}`, { status: stop ? "SUSPENDED" : "ACTIVE" }).then(() => { toast.success(t.common.saved); reload(); }, (e) => toast.error(e.message));
  };
  return (
    <Page title={T.title} lead={T.lead}>
      <DataTable rows={data} error={error} loading={loading} onRetry={reload} empty={{ title: T.empty }} columns={[
        { header: t.common.name, value: (l) => l.name, cell: (l) => <span className="font-medium">{l.name}</span> }, { header: t.auth.labCode, value: (l) => l.code, mono: true }, { header: t.settings.accreditationNo, value: (l) => l.accreditationNo },
        { header: T.users, value: (l) => l._count.users, align: "right" }, { header: T.protocols, value: (l) => l._count.protocols, align: "right" }, { header: T.equipment, value: (l) => l._count.equipment, align: "right" },
        { header: T.created, value: (l) => isoDate(l.createdAt), cell: (l) => date(l.createdAt) }, { header: t.common.status, value: (l) => labelOf(l.status), cell: (l) => <StatusBadge code={l.status} label={l.status === "ACTIVE" ? t.settings.active : undefined} /> },
      ]} actions={(l) => <Button size="sm" variant={l.status === "ACTIVE" ? "danger" : "secondary"} onClick={() => change(l)}>{l.status === "ACTIVE" ? T.suspend : T.activate}</Button>} />
    </Page>
  );
}
