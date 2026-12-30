import { AlertTriangle, Archive, Ban, CheckCircle2, CircleDashed, Clock, FileEdit, Hourglass, XCircle } from "lucide-react";
import { daysLeft } from "@shared/index";
import { t } from "../i18n/uz";
import { Badge, type Tone } from "./ui/index";

const S: Record<string, [Tone, typeof Clock]> = {
  DRAFT: ["neutral", FileEdit], REVIEW: ["info", Hourglass], APPROVED: ["ok", CheckCircle2], ARCHIVED: ["neutral", Archive], CANCELLED: ["bad", Ban], REPLACED: ["warn", AlertTriangle],
  ACTIVE: ["ok", CheckCircle2], DUE_SOON: ["warn", Clock], EXPIRED: ["bad", AlertTriangle], BLOCKED: ["bad", Ban], RETIRED: ["neutral", Archive], DEPLETED: ["neutral", CircleDashed], SUSPENDED: ["bad", Ban],
  VERIFIED: ["ok", CheckCircle2], NOT_VERIFIED: ["neutral", CircleDashed], PLANNED: ["neutral", CircleDashed],
  MUVOFIQ: ["ok", CheckCircle2], NOMUVOFIQ: ["bad", XCircle], MUVOFIQ_EMAS: ["bad", XCircle], SHARTLI: ["warn", AlertTriangle], YAROQLI: ["ok", CheckCircle2], YAROQSIZ: ["bad", XCircle],
  QONIQARLI: ["ok", CheckCircle2], SHUBHALI: ["warn", AlertTriangle], QONIQARSIZ: ["bad", XCircle],
  OPEN: ["bad", AlertTriangle], ASSESSING: ["warn", Hourglass], CLOSED: ["ok", CheckCircle2], OCHIQ: ["bad", AlertTriangle], BAJARILMOQDA: ["warn", Hourglass], YOPILDI: ["ok", CheckCircle2],
};

export const labelOf = (code?: string | null) => (code && t.status[code]) || code || "—";
export const toneOf = (code?: string | null): Tone => (code && S[code]?.[0]) || "neutral";

/** The same state looks the same on every screen: colour, icon and word. */
export function StatusBadge({ code, label }: { code?: string | null; label?: string }) {
  if (!code) return <>—</>;
  const [tone, Icon] = S[code] ?? ["neutral", CircleDashed];
  return <Badge tone={tone} icon={<Icon aria-hidden />}>{label ?? labelOf(code)}</Badge>;
}

const ringColor = { ACTIVE: "rgb(var(--ok))", DUE_SOON: "rgb(var(--warn))", EXPIRED: "rgb(var(--bad))" };

/** Days until the due date as a closing circle. */
export function StatusRing({ due, total = 365, state, size = 44 }: { due: string | Date | null; total?: number; state: "ACTIVE" | "DUE_SOON" | "EXPIRED"; size?: number }) {
  if (!due) return <span className="text-muted">—</span>;
  const left = daysLeft(due);
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  const part = Math.max(0, Math.min(1, left / total));
  const text = left > 999 ? "999+" : String(Math.abs(left));
  return (
    <span className="inline-flex items-center gap-2" title={left === 0 ? t.common.today : `${Math.abs(left)} ${left < 0 ? t.common.daysOver : t.common.daysLeft}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={left === 0 ? t.common.today : `${Math.abs(left)} ${left < 0 ? t.common.daysOver : t.common.daysLeft}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--line))" strokeWidth="3" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={ringColor[state]} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${left < 0 ? c : part * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        <text x="50%" y="50%" dy="0.35em" textAnchor="middle" fontSize={text.length > 3 ? 10 : 12} fontWeight="600" fill="rgb(var(--ink))">{text}</text>
      </svg>
      <span className="text-xs text-muted">{left === 0 ? t.common.today : left < 0 ? t.common.daysOver : t.common.daysLeft}</span>
    </span>
  );
}
