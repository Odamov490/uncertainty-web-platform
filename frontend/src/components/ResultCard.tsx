import { AlertTriangle, CheckCircle2, Copy, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { GumCalculationResult } from "@shared/index";
import { t } from "../i18n/uz";
import { cn } from "../lib/cn";
import { num, plain } from "../lib/format";
import { CountUp } from "./CountUp";
import { Button } from "./ui/index";

const T = t.result;
export const interval = (lo: number | null, hi: number | null, unit = "") =>
  lo !== null && hi !== null ? `${plain(lo)} – ${plain(hi)} ${unit}` : lo !== null ? `≥ ${plain(lo)} ${unit}` : hi !== null ? `≤ ${plain(hi)} ${unit}` : T.noLimits;

/** The conclusion with both one-sided probabilities of the ILAC-G8 rule. */
export function DecisionBanner({ result: g }: { result: GumCalculationResult }) {
  const d = g.decision;
  if (d.normMin === null && d.normMax === null) return <div className="rounded-lg bg-sunken px-4 py-3 text-sm text-muted">{T.noNorm}</div>;
  const ok = d.compliant;
  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <div role="status" className={cn("rounded-lg px-4 py-3", ok ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad")}>
      <div className="flex items-center gap-2 text-lg font-semibold"><Icon className="h-6 w-6 shrink-0" aria-hidden />{t.status[d.status]}</div>
      <div className="mt-1 text-sm">{T.norm}: <span className="font-mono">{interval(d.normMin, d.normMax, g.resultUnit)}</span></div>
      <div className="mt-1 flex flex-wrap gap-x-6 font-mono text-sm">
        <span>{T.pFrom} = {num(d.pFrom, 2)} %</span><span>{T.pTo} = {num(d.pTo, 2)} %</span>
      </div>
    </div>
  );
}

/** y ± U is the largest thing on the screen. */
export function ResultCard({ result: g }: { result: GumCalculationResult }) {
  const line = `${g.resultSymbol} = (${num(g.y, g.decimals)} ± ${num(g.U, g.decimals)}) ${g.resultUnit}, k = ${num(g.k, 2)}`;
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="font-mono text-xl font-semibold leading-tight sm:text-2xl" aria-live="polite">
          <span className="text-lg text-muted">{g.resultSymbol} = </span><CountUp value={g.y} decimals={g.decimals} /> <span className="text-primary">± <CountUp value={g.U} decimals={g.decimals} /></span> <span className="text-lg text-muted">{g.resultUnit}</span>
        </div>
        <Button size="sm" className="print:hidden" icon={<Copy className="h-4 w-4" />} onClick={() => navigator.clipboard.writeText(line).then(() => toast.success(t.common.copied), () => toast.error(T.copyFailed))}>{t.common.copy}</Button>
      </div>
      {g.warnings.length > 0 && (
        <ul className="mt-3 space-y-1">{g.warnings.map((w) => <li key={w} className="flex items-start gap-2 rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{w}</li>)}</ul>
      )}
    </div>
  );
}
