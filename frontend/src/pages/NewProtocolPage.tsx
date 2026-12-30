import { PencilLine } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { MathView } from "../components/MathView";
import { StatusBadge } from "../components/status";
import { Alert, Checkbox, Page, SkeletonRows } from "../components/ui/index";
import { useAuth, useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { today } from "../lib/format";
import { useApi } from "../lib/useApi";

const T = t.calc;
export default function NewProtocolPage() {
  const { user } = useAuth();
  const can = useCan();
  const navigate = useNavigate();
  const { data, error } = useApi<any[]>("/templates");
  const { data: equipment } = useApi<any[]>("/equipment");
  const [sample, setSample] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!can.write) return <Page title={T.pickTitle}><Alert tone="info" title={t.common.noAccess}>{t.common.noAccessHint}</Alert></Page>;

  const create = async (m: any | null) => {
    setBusy(true);
    const variables: string[] = m?.variables ?? ["x", "y"];
    // Instruments mapped to the method in the registry are filled in at once.
    const mapped = Object.entries((m?.equipmentMap ?? {}) as Record<string, string>).flatMap(([param, id]) => {
      const e = equipment?.find((x) => x.id === id);
      return e ? [{ id: e.id, param, name: e.name, range: e.range, unit: e.unit, error: e.error, mode: e.mode, serialNumber: e.serialNumber }] : [];
    });
    const meta = { ...(m?.defaultMeta ?? {}) };
    for (const e of mapped) meta[e.param] = { k: "2", ...meta[e.param], unit: e.unit || meta[e.param]?.unit || "", U: e.error, mode: e.mode };
    try {
      const p = await api.post("/protocols", {
        date: today(), normStd: m?.normStd ?? "", methodStd: m?.methodStd ?? "", templateId: m?.id ?? "", normDocumentId: m?.normDocumentId ?? "", methodDocumentId: m?.methodDocumentId ?? "",
        resultSymbol: m?.resultSymbol ?? "X", resultUnit: m?.resultUnit ?? "", formula: m?.formula ?? "x/y", variables, meta,
        equipment: mapped.length ? mapped : sample ? m?.defaultEquipment ?? [] : [],
        rows: sample && m?.defaultRows?.length ? m.defaultRows : Array.from({ length: 3 }, () => Object.fromEntries(variables.map((v) => [v, ""]))),
        correlations: m?.defaultCorrelations ?? [], executors: user ? [{ cat: user.category, name: user.fullName }] : [], normMin: m?.normMin ?? "", normMax: m?.normMax ?? "",
      });
      navigate(`/protocols/${p.id}`, { replace: true });
    } catch (err: any) {
      toast.error(err.message);
      setBusy(false);
    }
  };
  const card = "flex min-h-[128px] flex-col gap-2 rounded-xl border border-line bg-surface p-4 text-left transition-colors hover:border-primary disabled:opacity-60";
  return (
    <Page title={T.pickTitle} lead={T.pickLead}>
      <Checkbox label={T.withSample} checked={sample} onChange={(e) => setSample(e.target.checked)} />
      {error && <Alert>{error}</Alert>}
      {!data && !error ? <SkeletonRows /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <button type="button" disabled={busy} onClick={() => create(null)} className={card}>
            <PencilLine className="h-5 w-5 text-primary" aria-hidden /><span className="font-semibold">{T.blank}</span><span className="text-sm text-muted">{T.blankHint}</span>
          </button>
          {data?.map((m) => (
            <button key={m.id} type="button" disabled={busy} onClick={() => create(m)} className={card}>
              <span className="font-semibold">{m.name}</span>
              <MathView symbol={m.resultSymbol} formula={m.formula} variables={m.variables} className="text-base" />
              <span className="mt-auto pt-1"><StatusBadge code={m.verificationStatus} /></span>
            </button>
          ))}
        </div>
      )}
    </Page>
  );
}
