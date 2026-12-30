import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { type MethodBlocksInput, type MethodCriteriaInput, evaluateMethodVerification } from "@shared/index";
import { MethodResult } from "../components/MethodResult";
import { Alert, Badge, Card, Field, Page, btn, inputClass } from "../components/ui";
import { createMeVerificationApi, getMeVerificationApi, listTemplatesApi, updateMeVerificationApi } from "../services/api";
import type { FormulaTemplateItem } from "../types/platform";

const SAMPLE_BLOCKS: MethodBlocksInput = {
  repText: "10,12; 10,08; 10,15; 10,11; 10,09; 10,14; 10,10; 10,13; 10,07; 10,12",
  groupsText: "10,12; 10,08; 10,15\n10,11; 10,09; 10,14\n10,10; 10,13; 10,07",
  muRef: "10,00",
  uRef: "0,05",
  calText: "1; 0,101\n2; 0,198\n3; 0,305\n4; 0,399\n5; 0,502\n6; 0,598",
};
const SAMPLE_CRITERIA: MethodCriteriaInput = { maxRsdPct: "5", recMin: "95", recMax: "105", minR2: "0,995" };

export function MethodVerificationEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<FormulaTemplateItem[]>([]);
  const [head, setHead] = useState({
    methodTemplateId: "",
    methodStandard: "",
    analyte: "",
    matrix: "",
    date: new Date().toLocaleDateString("sv-SE"),
    conclusionNote: "",
  });
  const [blocks, setBlocks] = useState<MethodBlocksInput>({});
  const [criteria, setCriteria] = useState<MethodCriteriaInput>({});
  const [error, setError] = useState("");

  useEffect(() => {
    listTemplatesApi().then(setTemplates).catch((e) => setError(e.message));
    if (!id) return;
    getMeVerificationApi(id)
      .then((r) => {
        setHead({
          methodTemplateId: r.methodTemplateId || "",
          methodStandard: r.methodStandard,
          analyte: r.analyte,
          matrix: r.matrix,
          date: r.date,
          conclusionNote: r.conclusionNote,
        });
        setBlocks(r.blocks);
        setCriteria(r.criteria);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const evaluation = useMemo(() => {
    try {
      return { ok: true as const, result: evaluateMethodVerification(blocks, criteria) };
    } catch (err: any) {
      return { ok: false as const, message: err.message as string };
    }
  }, [blocks, criteria]);

  const chooseTemplate = (tid: string) => {
    const t = templates.find((x) => x.id === tid);
    setHead((h) => ({ ...h, methodTemplateId: tid, methodStandard: h.methodStandard || t?.methodStd || t?.name || "" }));
  };

  const save = async () => {
    setError("");
    if (!head.methodStandard.trim()) return setError("Metod standartini kiriting");
    if (!evaluation.ok) return setError(evaluation.message);
    try {
      const payload = { ...head, methodTemplateId: head.methodTemplateId || null, blocks, criteria };
      const saved = id ? await updateMeVerificationApi(id, payload) : await createMeVerificationApi(payload);
      navigate(`/verification/method/${saved.id}`);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const block = (k: keyof MethodBlocksInput, label: string, rows = 0, hint?: string) => (
    <Field label={label} hint={hint}>
      {rows ? (
        <textarea rows={rows} value={blocks[k] || ""} onChange={(e) => setBlocks({ ...blocks, [k]: e.target.value })} className={`${inputClass} font-mono`} />
      ) : (
        <input value={blocks[k] || ""} onChange={(e) => setBlocks({ ...blocks, [k]: e.target.value })} className={`${inputClass} font-mono`} />
      )}
    </Field>
  );
  const crit = (k: keyof MethodCriteriaInput, label: string) => (
    <Field label={label}>
      <input value={criteria[k] || ""} onChange={(e) => setCriteria({ ...criteria, [k]: e.target.value })} className={`${inputClass} font-mono`} />
    </Field>
  );
  const pair = "grid sm:grid-cols-2 gap-4";

  return (
    <Page
      title={id ? "Metod verifikatsiyasini tahrirlash" : "Yangi metod verifikatsiyasi"}
      lead="Faqat kerakli bloklarni to‘ldiring. Sonlarni nuqtali vergul, probel yoki yangi qator bilan ajrating; Excel’dan nusxalab qo‘yish ham mumkin."
      actions={!id && <button type="button" onClick={() => { setBlocks(SAMPLE_BLOCKS); setCriteria(SAMPLE_CRITERIA); }} className={btn.ghost}>Namuna bilan to‘ldirish</button>}
    >
      <Card>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <Field label="Usul shabloni (ixtiyoriy)">
            <select value={head.methodTemplateId} onChange={(e) => chooseTemplate(e.target.value)} className={inputClass}>
              <option value="">Tanlanmagan</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
          <Field label="Metod standarti"><input value={head.methodStandard} onChange={(e) => setHead({ ...head, methodStandard: e.target.value })} className={inputClass} /></Field>
          <Field label="Ko‘rsatkich"><input value={head.analyte} onChange={(e) => setHead({ ...head, analyte: e.target.value })} className={inputClass} /></Field>
          <Field label="Namuna / matritsa"><input value={head.matrix} onChange={(e) => setHead({ ...head, matrix: e.target.value })} className={inputClass} /></Field>
          <Field label="Sana"><input type="date" value={head.date} onChange={(e) => setHead({ ...head, date: e.target.value })} className={inputClass} /></Field>
        </div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-5">
        <Card title="B1. Takrorlanuvchanlik">
          <div className="space-y-4">
            {block("repText", "Parallel o‘lchash natijalari", 3)}
            <div className={pair}>{crit("maxRsdPct", "Ruxsat etilgan RSD, %")}{crit("sigmaR", "Standartdagi σ_r")}</div>
          </div>
        </Card>
        <Card title="B2. Oraliq aniqlik">
          <div className="space-y-4">
            {block("groupsText", "Har bir qator — bir kun yoki bir ijrochi", 3)}
            {crit("maxRsdIpPct", "Ruxsat etilgan RSD, % (bo‘sh bo‘lsa B1 mezoni olinadi)")}
          </div>
        </Card>
        <Card title="B3. To‘g‘rilik (siljish)">
          <div className="space-y-4">
            <div className={pair}>{block("muRef", "Etalon qiymati μ_ref")}{block("uRef", "Etalonning standart noaniqligi u_ref (k = 1)")}</div>
            {block("trueText", "Etalon namunadagi natijalar", 2, "Bo‘sh qoldirilsa, B1 natijalari ishlatiladi")}
            <div className={pair}>{crit("recMin", "Qaytarilish, min %")}{crit("recMax", "Qaytarilish, max %")}</div>
          </div>
        </Card>
        <Card title="B4–B5. Chiziqlilik, LOD va LOQ">
          <div className="space-y-4">
            {block("calText", "Kalibrlash nuqtalari: har qatorda X va Y", 4)}
            {block("blankText", "Bo‘sh namuna natijalari", 0, "Kiritilsa, LOD va LOQ shu bo‘yicha hisoblanadi (n ≥ 7 tavsiya etiladi)")}
            <div className={pair}>{crit("minR2", "R² kamida")}{crit("maxLoq", "LOQ ko‘pi bilan")}</div>
          </div>
        </Card>
      </div>

      <Card title="Natija">
        <div className="space-y-4">
          <div className="max-w-xs">{crit("maxUPct", "B6. Maqsadli noaniqlik U, % (ixtiyoriy)")}</div>
          {evaluation.ok ? (
            <>
              <div className="text-sm">Xulosa: <Badge code={evaluation.result.conclusion} /></div>
              {evaluation.result.noCriteria.length > 0 && (
                <Alert kind="warn">{evaluation.result.noCriteria.join(", ")} uchun qabul mezoni kiritilmagan, shuning uchun xulosa to‘liq “muvofiq” bo‘la olmaydi.</Alert>
              )}
              <MethodResult result={evaluation.result} criteria={criteria} />
            </>
          ) : (
            <p className="text-sm text-slate-500">{evaluation.message}</p>
          )}
          <Field label="Xulosaga izoh"><textarea rows={2} value={head.conclusionNote} onChange={(e) => setHead({ ...head, conclusionNote: e.target.value })} className={inputClass} /></Field>
        </div>
      </Card>
      <Alert>{error}</Alert>
      <div className="flex gap-2">
        <button type="button" onClick={save} className={btn.primary}>Qoralama sifatida saqlash</button>
        <button type="button" onClick={() => navigate(-1)} className={btn.ghost}>Bekor qilish</button>
      </div>
    </Page>
  );
}
