import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { MethodResult } from "../components/MethodResult";
import { RecordActions } from "../components/RecordActions";
import { ReportSheet, reportTable } from "../components/ReportSheet";
import { Alert, Badge, Page, labelOf } from "../components/ui";
import { getMeVerificationApi, meVerificationActionApi } from "../services/api";

const DATA_LABELS: Array<[string, string]> = [
  ["repText", "Takrorlanuvchanlik natijalari"],
  ["groupsText", "Oraliq aniqlik guruhlari"],
  ["trueText", "Etalon namunadagi natijalar"],
  ["muRef", "Etalon qiymati μ_ref"],
  ["uRef", "u_ref (k = 1)"],
  ["calText", "Kalibrlash nuqtalari (X, Y)"],
  ["blankText", "Bo‘sh namuna natijalari"],
];

export function MethodVerificationReport() {
  const { id = "" } = useParams();
  const [r, setR] = useState<any>(null);
  const [error, setError] = useState("");
  const load = () => getMeVerificationApi(id).then(setR).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [id]);
  if (!r) return <Page title="Metod verifikatsiyasi"><Alert>{error}</Alert></Page>;
  return (
    <Page title={r.number}>
      <RecordActions record={r} basePath="/verification/method" run={meVerificationActionApi} onChanged={load} />
      <ReportSheet
        title="Metod verifikatsiyasi hisoboti"
        basis="ISO/IEC 17025:2017, 7.2.1.5-band; ISO 5725; ISO 11352"
        number={r.number}
        verifyToken={r.verifyToken}
        performedBy={r.performedBy && `${r.performedBy.category} ${r.performedBy.fullName}`}
        meta={[
          ["Raqam va sana", `${r.number}, ${r.date}`],
          ["Holat", <Badge key="s" code={r.status} />],
          ["Metod standarti", r.methodStandard],
          ["Ko‘rsatkich", r.analyte],
          ["Namuna / matritsa", r.matrix],
        ]}
      >
        <div>
          <h3 className="font-bold text-sm mb-2">1. Dastlabki ma’lumotlar</h3>
          <table className={reportTable}>
            <tbody>
              {DATA_LABELS.filter(([k]) => r.blocks[k]?.trim()).map(([k, label]) => (
                <tr key={k}><th className="text-left w-1/3">{label}</th><td className="font-mono whitespace-pre-line">{r.blocks[k]}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <h3 className="font-bold text-sm mb-2">2. Natijalar</h3>
          {r.result && <MethodResult result={r.result} criteria={r.criteria} />}
        </div>
        <div className="border-2 border-slate-900 p-3 text-center font-extrabold">Xulosa: {labelOf(r.conclusion)}</div>
        {r.result?.noCriteria?.length > 0 && <p className="text-xs">Qabul mezoni kiritilmagan bloklar: {r.result.noCriteria.join(", ")}.</p>}
        {r.conclusionNote && <p className="text-xs"><strong>Izoh:</strong> {r.conclusionNote}</p>}
      </ReportSheet>
    </Page>
  );
}
