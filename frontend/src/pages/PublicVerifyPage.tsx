import { CheckCircle2, CircleHelp, XCircle } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { StatusBadge } from "../components/status";
import { Logo } from "../components/shell/AppShell";
import { Alert, Facts, SkeletonRows } from "../components/ui/index";
import { t } from "../i18n/uz";
import { cn } from "../lib/cn";
import { date } from "../lib/format";
import { useApi } from "../lib/useApi";

const T = t.verify;
export default function PublicVerifyPage() {
  const { token } = useParams();
  const { data: d, error, loading } = useApi(`/verify/${encodeURIComponent(token ?? "")}`);
  const state = !d ? "none" : d.status === "APPROVED" || d.status === "ARCHIVED" ? "ok" : d.status === "CANCELLED" ? "bad" : "warn";
  const Icon = state === "ok" ? CheckCircle2 : state === "warn" ? CircleHelp : XCircle;
  const title = { ok: T.ok, warn: T.notApproved, bad: T.cancelled, none: T.notFound }[state];
  return (
    <main className="mx-auto min-h-dvh max-w-xl px-4 py-10">
      <Link to="/"><Logo /></Link>
      <h1 className="mt-8 text-xl font-semibold tracking-tight">{T.title}</h1>
      {loading ? <div className="mt-6"><SkeletonRows rows={4} /></div> : (
        <div className="mt-6 overflow-hidden rounded-xl border border-line bg-surface">
          <div className={cn("flex items-center gap-3 p-4 md:p-6", state === "ok" ? "bg-ok-soft text-ok" : state === "warn" ? "bg-warn-soft text-warn" : "bg-bad-soft text-bad")} role="status">
            <Icon className="h-8 w-8 shrink-0" aria-hidden /><div className="text-lg font-semibold">{title}</div>
          </div>
          <div className="p-4 md:p-6">
            {d ? (
              <Facts items={[
                [t.common.code, <span className="font-mono">{d.number}</span>], [T.kind, T.kinds[d.kind]], [T.subject, d.subject], [t.common.date, date(d.date)],
                [T.conclusion, d.conclusion !== "—" && <StatusBadge code={d.conclusion} />], [T.approvedAt, date(d.approvedAt)], [T.laboratory, d.laboratory.name], [t.form.accreditation, d.laboratory.accreditationNo],
              ]} />
            ) : <><p className="text-sm text-muted">{T.notFoundHint}</p>{error && <Alert className="mt-4">{error}</Alert>}</>}
          </div>
        </div>
      )}
    </main>
  );
}
