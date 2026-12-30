import { CheckCircle2, Delete, Keyboard, XCircle } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { validateFormula } from "@shared/index";
import { t } from "../i18n/uz";
import { cn } from "../lib/cn";
import { MathView } from "./MathView";
import { Button, Field, Input } from "./ui/index";

const T = t.calc;
/** Label, text before the selection, text after it. */
const KEYS: Array<[string, string, string?]> = [
  ["+", "+"], ["−", "-"], ["×", "*"], ["÷", "/"], ["( )", "(", ")"], ["a/b", "(", ")/()"], ["xʸ", "^"], ["x²", "", "^2"], ["x³", "", "^3"], ["10ˣ", "10^"],
  ["√", "sqrt(", ")"], ["³√", "cbrt(", ")"], ["ⁿ√", "nthroot(4, ", ")"], ["|x|", "abs(", ")"], ["π", "pi"], ["e", "e"], ["exp", "exp(", ")"], ["ln", "ln(", ")"], ["lg", "lg(", ")"], ["log₂", "log2(", ")"],
  ["sin", "sin(", ")"], ["cos", "cos(", ")"], ["tan", "tan(", ")"], ["asin", "asin(", ")"], ["acos", "acos(", ")"], ["atan", "atan(", ")"], ["min", "min(", ", )"], ["max", "max(", ", )"], ["round", "round(", ")"],
];

/** Formula field with a keypad, variable chips and the formula drawn as mathematics. */
export function FormulaEditor({ symbol, formula, variables, onChange, disabled }: { symbol: string; formula: string; variables: string[]; onChange: (v: string) => void; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [pad, setPad] = useState(true);
  const check = useMemo(() => validateFormula(formula, variables), [formula, variables]);

  /** Wraps the selection, or puts the caret between the two parts. */
  const insert = (before: string, after = "") => {
    const el = ref.current;
    const [a, b] = [el?.selectionStart ?? formula.length, el?.selectionEnd ?? formula.length];
    const selected = formula.slice(a, b);
    onChange(formula.slice(0, a) + before + selected + after + formula.slice(b));
    const caret = a + before.length + selected.length + (selected || !before ? after.length - (after.endsWith("()") ? 1 : 0) : 0);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(caret, caret);
    });
  };
  const erase = () => {
    const el = ref.current;
    const [a, b] = [el?.selectionStart ?? formula.length, el?.selectionEnd ?? formula.length];
    const from = a === b ? Math.max(0, a - 1) : a;
    onChange(formula.slice(0, from) + formula.slice(b));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(from, from);
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-end gap-2">
        <Field label={`${T.formula}: ${symbol || "X"} =`} className="min-w-0 flex-1">
          <Input ref={ref} value={formula} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="formula" spellCheck={false} autoCapitalize="off" autoCorrect="off" maxLength={500} aria-invalid={!check.ok || undefined} />
        </Field>
        {!disabled && <Button size="icon" className="md:h-10 md:w-10" aria-pressed={pad} aria-label={T.keypad} onClick={() => setPad(!pad)}><Keyboard className="h-4 w-4" /></Button>}
      </div>
      <div className={cn("rounded-lg px-4 py-3", check.ok ? "bg-sunken" : "bg-bad-soft")}>
        {check.ok ? <div className="overflow-x-auto py-1"><MathView symbol={symbol || "X"} formula={formula} variables={variables} /></div> : <div className="flex items-start gap-2 text-sm text-bad" role="alert"><XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{check.error}</div>}
        {check.ok && <div className="mt-1 flex items-center gap-1 text-xs text-ok"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden />{T.formulaOk}</div>}
      </div>
      {!disabled && (
        <div className="flex flex-wrap gap-1.5">
          {variables.map((v) => <button key={v} type="button" onClick={() => insert(v)} aria-label={`${T.insert}: ${v}`} className="formula min-h-touch min-w-[44px] rounded-lg bg-primary-soft px-3 text-sm font-semibold text-primary hover:bg-primary hover:text-primary-ink md:min-h-[32px]">{v}</button>)}
        </div>
      )}
      {!disabled && pad && (
        <div className="grid grid-cols-6 gap-1 sm:grid-cols-10">
          {KEYS.map(([label, before, after]) => <button key={label} type="button" onClick={() => insert(before, after)} className="min-h-touch rounded-md border border-line bg-surface text-sm hover:bg-sunken active:bg-primary-soft md:min-h-[34px]">{label}</button>)}
          <button type="button" aria-label={T.backspace} onClick={erase} className="flex min-h-touch items-center justify-center rounded-md border border-line bg-surface hover:bg-sunken md:min-h-[34px]"><Delete className="h-4 w-4" /></button>
        </div>
      )}
    </div>
  );
}
