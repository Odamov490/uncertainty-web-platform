import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { type DecisionRuleType, type EquipmentPointInput, evaluateEquipmentVerification } from "@shared/index";
import { EquipmentResult } from "../components/EquipmentResult";
import { Alert, Badge, Card, Field, Page, btn, inputClass, labelOf } from "../components/ui";
import { createEqVerificationApi, getEqVerificationApi, listEquipmentApi, updateEqVerificationApi } from "../services/api";
import type { EquipmentCatalogItem } from "../types/platform";

const BLANK: EquipmentPointInput = { nominal: "", readings: "", referenceU: "", referenceK: "2", resolution: "", mpe: "", mpeMode: "abs" };
const COMPARISON_FIELDS = [
  ["xLab", "Laboratoriya natijasi x_lab"],
  ["xRef", "Etalon qiymati x_ref"],
  ["uLab", "U_lab (k = 2)"],
  ["uRef", "U_ref (k = 2)"],
  ["sigmaPt", "σ_pt (z uchun)"],
] as const;

export function EquipmentVerificationEditor() {
  const { id } = useParams();
  const [query] = useSearchParams();
  const navigate = useNavigate();
  const [equipment, setEquipment] = useState<EquipmentCatalogItem[]>([]);
  const [equipmentId, setEquipmentId] = useState(query.get("equipment") || "");
  const [type, setType] = useState<"MULTIPOINT" | "COMPARISON">("MULTIPOINT");
  const [date, setDate] = useState(new Date().toLocaleDateString("sv-SE"));
  const [rule, setRule] = useState<DecisionRuleType>("GUARD_BAND");
  const [points, setPoints] = useState<EquipmentPointInput[]>([{ ...BLANK }]);
  const [comp, setComp] = useState({ xLab: "", xRef: "", uLab: "", uRef: "", sigmaPt: "" });
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    listEquipmentApi().then(setEquipment).catch((e) => setError(e.message));
    if (!id) return;
    getEqVerificationApi(id)
      .then((r) => {
        setEquipmentId(r.equipmentId);
        setType(r.type === "COMPARISON" ? "COMPARISON" : "MULTIPOINT");
        setDate(r.date);
        setRule(r.criteria.rule || "GUARD_BAND");
        if (r.data.points) setPoints(r.data.points);
        if (r.data.comp) setComp(r.data.comp);
        setNote(r.conclusionNote);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const data = type === "MULTIPOINT" ? { points } : { comp };
  const evaluation = useMemo(() => {
    try {
      return { ok: true as const, ...evaluateEquipmentVerification(type, { rule }, data) };
    } catch (err: any) {
      return { ok: false as const, message: err.message as string };
    }
  }, [type, rule, points, comp]);

  const setPoint = (i: number, k: keyof EquipmentPointInput, v: string) =>
    setPoints((ps) => ps.map((p, j) => (j === i ? { ...p, [k]: v } : p)));

  const save = async () => {
    setError("");
    if (!equipmentId) return setError("Uskunani tanlang");
    if (!evaluation.ok) return setError(evaluation.message);
    const payload = { equipmentId, type, date, criteria: { rule }, data, conclusionNote: note };
    try {
      const saved = id ? await updateEqVerificationApi(id, payload) : await createEqVerificationApi(payload);
      navigate(`/verification/equipment/${saved.id}`);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const cell = "w-full min-w-[84px] px-2 py-1.5 border border-slate-300 rounded font-mono text-sm";
  return (
    <Page title={id ? "Qurilma verifikatsiyasini tahrirlash" : "Yangi qurilma verifikatsiyasi"}>
      <Card>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Field label="Uskuna">
            <select value={equipmentId} disabled={Boolean(id)} onChange={(e) => setEquipmentId(e.target.value)} className={inputClass}>
              <option value="">Tanlang...</option>
              {equipment.filter((e) => e.status !== "RETIRED" || e.id === equipmentId).map((e) => (
                <option key={e.id} value={e.id}>{e.name} {e.serialNumber && `№ ${e.serialNumber}`} — {labelOf(e.status)}</option>
              ))}
            </select>
          </Field>
          <Field label="Sana"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} /></Field>
          <Field label="Tekshiruv turi">
            <select value={type} onChange={(e) => setType(e.target.value as typeof type)} className={inputClass}>
              <option value="MULTIPOINT">Ko‘p nuqtali tekshiruv</option>
              <option value="COMPARISON">Etalon bilan taqqoslash (En, z)</option>
            </select>
          </Field>
          {type === "MULTIPOINT" && (
            <Field label="Qaror qoidasi">
              <select value={rule} onChange={(e) => setRule(e.target.value as DecisionRuleType)} className={inputClass}>
                <option value="GUARD_BAND">Himoya polosasi: |E| + U ≤ MPE</option>
                <option value="SIMPLE">Oddiy qabul: |E| ≤ MPE</option>
                <option value="ILAC_G8">Ehtimollik: P ≥ 95%</option>
              </select>
            </Field>
          )}
        </div>
      </Card>

      {type === "MULTIPOINT" ? (
        <Card title="Tekshiruv nuqtalari">
          <div className="overflow-x-auto">
            <table className="w-full text-xs [&_td]:p-1 [&_th]:p-1 text-left">
              <thead><tr><th>Nominal</th><th className="min-w-[240px]">Ko‘rsatkichlar</th><th>U etalon</th><th>k</th><th>Bo‘lim qiymati</th><th>MPE (±)</th><th>MPE turi</th><th /></tr></thead>
              <tbody>
                {points.map((p, i) => (
                  <tr key={i}>
                    <td><input aria-label="Nominal" value={p.nominal} onChange={(e) => setPoint(i, "nominal", e.target.value)} className={cell} /></td>
                    <td><input aria-label="Ko‘rsatkichlar" value={p.readings} placeholder="99,96; 100,01; 99,98" onChange={(e) => setPoint(i, "readings", e.target.value)} className={cell} /></td>
                    <td><input aria-label="U etalon" value={p.referenceU} onChange={(e) => setPoint(i, "referenceU", e.target.value)} className={cell} /></td>
                    <td><input aria-label="k" value={p.referenceK} onChange={(e) => setPoint(i, "referenceK", e.target.value)} className={cell} /></td>
                    <td><input aria-label="Bo‘lim qiymati" value={p.resolution} onChange={(e) => setPoint(i, "resolution", e.target.value)} className={cell} /></td>
                    <td><input aria-label="MPE" value={p.mpe} onChange={(e) => setPoint(i, "mpe", e.target.value)} className={cell} /></td>
                    <td>
                      <select aria-label="MPE turi" value={p.mpeMode} onChange={(e) => setPoint(i, "mpeMode", e.target.value)} className={cell}>
                        <option value="abs">mutlaq</option><option value="pct">%</option>
                      </select>
                    </td>
                    <td>{points.length > 1 && <button type="button" aria-label="Nuqtani o‘chirish" onClick={() => setPoints(points.filter((_, j) => j !== i))} className="px-2 text-rose-700 font-bold">×</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" onClick={() => setPoints([...points, { ...BLANK }])} className={`${btn.ghost} mt-3`}>Nuqta qo‘shish</button>
        </Card>
      ) : (
        <Card title="Taqqoslash ma’lumotlari">
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {COMPARISON_FIELDS.map(([k, label]) => (
              <Field key={k} label={label}><input value={comp[k]} onChange={(e) => setComp({ ...comp, [k]: e.target.value })} className={`${inputClass} font-mono`} /></Field>
            ))}
          </div>
        </Card>
      )}

      <Card title="Natija">
        {evaluation.ok ? (
          <div className="space-y-3">
            <div className="text-sm">Xulosa: <Badge code={evaluation.conclusion} /></div>
            <EquipmentResult type={type} result={evaluation.result} />
          </div>
        ) : (
          <p className="text-sm text-slate-500">{evaluation.message}</p>
        )}
        <Field label="Xulosaga izoh" className="mt-4"><textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} /></Field>
      </Card>
      <Alert>{error}</Alert>
      <div className="flex gap-2">
        <button type="button" onClick={save} className={btn.primary}>Qoralama sifatida saqlash</button>
        <button type="button" onClick={() => navigate(-1)} className={btn.ghost}>Bekor qilish</button>
      </div>
    </Page>
  );
}
