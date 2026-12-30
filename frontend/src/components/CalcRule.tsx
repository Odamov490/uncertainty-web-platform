import { TABLE_G1_NORMAL, TABLE_G1_RECTANGULAR } from "@shared/index";
import { t } from "../i18n/uz";
import { Field, Select } from "./ui/index";

export interface CalcRuleValue { calcMode: string; coverageMethod: string; coverageDistribution: string; coverageProbability: number }
const T = t.calcRule;

/** How k is obtained. The laboratory's metrologist decides, so every option stays available. */
export function CalcRule({ value, onChange, disabled }: { value: CalcRuleValue; onChange: (v: CalcRuleValue) => void; disabled?: boolean }) {
  const set = (patch: Partial<CalcRuleValue>) => onChange({ ...value, ...patch });
  const kind = value.calcMode === "legacy" ? "legacy" : value.coverageMethod;
  const table = value.coverageDistribution === "rectangular" ? TABLE_G1_RECTANGULAR : TABLE_G1_NORMAL;
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Field label={T.rule} hint={T.hints[kind]}>
        <Select
          disabled={disabled}
          value={kind}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "legacy") set({ calcMode: "legacy" });
            else set({ calcMode: "gum", coverageMethod: v, coverageDistribution: "normal", coverageProbability: 95.45 });
          }}
          options={[{ value: "student_t", label: T.student }, { value: "table_g1", label: T.table }, { value: "legacy", label: T.legacy }]}
        />
      </Field>
      {kind === "student_t" && (
        <Field label={T.probability}>
          <Select disabled={disabled} value={String(value.coverageProbability)} onChange={(e) => set({ coverageProbability: Number(e.target.value) })} options={[{ value: "95.45", label: "95,45 %" }, { value: "95", label: "95 %" }, ...([95, 95.45].includes(value.coverageProbability) ? [] : [{ value: String(value.coverageProbability), label: `${String(value.coverageProbability).replace(".", ",")} %` }])]} />
        </Field>
      )}
      {kind === "table_g1" && (
        <>
          <Field label={T.distribution}>
            <Select disabled={disabled} value={value.coverageDistribution} onChange={(e) => set({ coverageDistribution: e.target.value, coverageProbability: e.target.value === "rectangular" ? 95 : 95.45 })} options={[{ value: "normal", label: T.normal }, { value: "rectangular", label: T.rectangular }]} />
          </Field>
          <Field label={T.probability}>
            <Select disabled={disabled} value={String(value.coverageProbability)} onChange={(e) => set({ coverageProbability: Number(e.target.value) })} options={table.map((r) => ({ value: String(r.p), label: r.label }))} />
          </Field>
        </>
      )}
    </div>
  );
}
/** One line for documents: which rule produced k. */
export const describeRule = (v: Omit<CalcRuleValue, "coverageProbability"> & { coverageProbability: number }) =>
  v.calcMode === "legacy" ? T.legacy : `${v.coverageMethod === "table_g1" ? T.table : T.student}, P = ${String(v.coverageProbability).replace(".", ",")} %`;
