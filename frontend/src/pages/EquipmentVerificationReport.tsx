import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { EquipmentResult } from "../components/EquipmentResult";
import { RecordActions } from "../components/RecordActions";
import { ReportSheet } from "../components/ReportSheet";
import { Alert, Badge, Page, labelOf } from "../components/ui";
import { eqVerificationActionApi, getEqVerificationApi } from "../services/api";

const RULES: Record<string, string> = {
  GUARD_BAND: "Himoya polosasi: |E| + U ≤ MPE",
  SIMPLE: "Oddiy qabul: |E| ≤ MPE",
  ILAC_G8: "Ehtimollik: P ≥ 95%",
};

export function EquipmentVerificationReport() {
  const { id = "" } = useParams();
  const [r, setR] = useState<any>(null);
  const [error, setError] = useState("");
  const load = () => getEqVerificationApi(id).then(setR).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [id]);
  if (!r) return <Page title="Qurilma verifikatsiyasi"><Alert>{error}</Alert></Page>;
  const comparison = r.type === "COMPARISON";
  return (
    <Page title={r.number}>
      <RecordActions record={r} basePath="/verification/equipment" run={eqVerificationActionApi} onChanged={load} />
      <ReportSheet
        title="Qurilma verifikatsiyasi bayonnomasi"
        basis={comparison ? "ISO 13528 baholash mezonlari" : "ISO/IEC Guide 98-3 va ILAC-G8:09/2019 asosida"}
        number={r.number}
        verifyToken={r.verifyToken}
        performedBy={r.performedBy && `${r.performedBy.category} ${r.performedBy.fullName}`}
        meta={[
          ["Raqam va sana", `${r.number}, ${r.date}`],
          ["Holat", <Badge key="s" code={r.status} />],
          ["Uskuna", r.equipment.name],
          ["Seriya raqami / ichki kod", [r.equipment.serialNumber, r.equipment.code].filter(Boolean).join(" / ")],
          ["Kalibrlash sertifikati", r.equipment.certificateNo],
          ...(comparison ? [] : ([["Qaror qoidasi", RULES[r.criteria.rule] || r.criteria.rule]] as Array<[string, string]>)),
        ]}
      >
        <EquipmentResult type={r.type} result={r.result} />
        <div className="border-2 border-slate-900 p-3 text-center font-extrabold">Xulosa: {labelOf(r.conclusion)}</div>
        {r.conclusionNote && <p className="text-xs"><strong>Izoh:</strong> {r.conclusionNote}</p>}
      </ReportSheet>
    </Page>
  );
}
