import { ArrowRight, Plus } from "lucide-react";
import React from "react";
import { Link } from "react-router-dom";
import { CountUp } from "../components/CountUp";
import { StatusBadge, labelOf } from "../components/status";
import { Alert, Button, Card, EmptyState, Page, SkeletonRows } from "../components/ui/index";
import { useAuth, useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { cn } from "../lib/cn";
import { date, num, plain } from "../lib/format";
import { useApi } from "../lib/useApi";

const T = t.dashboard;

function TaskGroup({ title, items }: { title: string; items: Array<{ id: string; to: string; main: string; side?: React.ReactNode }> }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">{title}<span className="rounded bg-sunken px-1.5 text-xs text-muted">{items.length}</span></h3>
      <ul className="divide-y divide-line/60">
        {items.slice(0, 6).map((i) => (
          <li key={i.id}>
            <Link to={i.to} className="flex min-h-touch items-center justify-between gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-sunken md:min-h-[40px]">
              <span className="min-w-0 break-words">{i.main}</span>
              <span className="shrink-0 text-xs text-muted">{i.side}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const BAR = { ACTIVE: "bg-ok", DUE_SOON: "bg-warn", EXPIRED: "bg-bad", BLOCKED: "bg-ink" } as const;

export default function DashboardPage() {
  const { user } = useAuth();
  const can = useCan();
  const { data: d, error, reload } = useApi("/dashboard");
  const actions = can.write && <Button asChild variant="primary"><Link to="/protocols/new"><Plus className="h-4 w-4" />{t.nav.newCalc}</Link></Button>;
  if (!d) return <Page title={T.title} actions={actions}>{error ? <Alert action={<Button size="sm" onClick={reload}>{t.common.retry}</Button>}>{error}</Alert> : <SkeletonRows rows={8} />}</Page>;

  const tasks = [
    { title: T.openCases, items: d.openCases.map((x: any) => ({ id: x.id, to: `/nonconformities/${x.id}`, main: `${x.number}: ${x.description}`, side: date(x.openedAt) })) },
    { title: T.review, items: d.review.map((x: any) => ({ id: x.id, to: x.link, main: `${x.number}: ${x.title}`, side: date(x.date) })) },
    { title: T.controlAlerts, items: d.controlAlerts.map((x: any) => ({ id: x.id, to: `/verification/control-charts?id=${x.series.id}`, main: x.series.name, side: `${date(x.date)}, ${plain(x.value)} ${x.series.unit}` })) },
    { title: T.dueEquipment, items: d.dueEquipment.map((x: any) => ({ id: x.id, to: `/equipment/${x.id}`, main: [x.code, x.name].filter(Boolean).join(" · "), side: <StatusBadge code={x.status} label={date(x.due)} /> })) },
    { title: T.dueMaterials, items: d.dueMaterials.map((x: any) => ({ id: x.id, to: "/reference-materials", main: x.name, side: date(x.validUntil) })) },
    { title: T.dueQc, items: d.dueQc.map((x: any) => ({ id: x.id, to: "/qc-plan", main: x.subject, side: date(x.nextDueAt) })) },
  ].filter((g) => g.items.length);
  const states = Object.entries(d.equipmentByStatus as Record<keyof typeof BAR, number>) as Array<[keyof typeof BAR, number]>;
  const total = d.totals.equipment;

  return (
    <Page title={T.title} lead={user?.fullName && `${T.hello}, ${user.fullName}`} actions={actions}>
      {d.blocked.length > 0 && (
        <Alert title={`${T.blocked}: ${d.blocked.length}`} action={<Button asChild size="sm"><Link to="/equipment?status=BLOCKED">{t.common.open}</Link></Button>}>
          {d.blocked.map((b: any) => b.name).join(", ")}
        </Alert>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        <Card title={T.tasks} className="lg:col-span-8">
          {tasks.length ? <div className="space-y-5">{tasks.map((g) => <TaskGroup key={g.title} {...g} />)}</div> : <EmptyState title={T.noTasks} hint={T.noTasksHint} />}
        </Card>
        <div className="space-y-4 lg:col-span-4">
          <Card title={T.equipmentState} actions={<Link to="/equipment" className="text-sm font-medium text-primary hover:underline">{t.nav.registry}</Link>}>
            <div className="text-2xl font-semibold"><CountUp value={total} /></div>
            {total > 0 && (
              <div className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded" aria-hidden>
                {states.filter(([, n]) => n).map(([s, n]) => <span key={s} className={BAR[s]} style={{ flex: n }} />)}
              </div>
            )}
            <ul className="mt-3 space-y-1">
              {states.map(([s, n]) => (
                <li key={s}><Link to={`/equipment?status=${s}`} className="flex min-h-touch items-center gap-2 rounded-lg px-1 hover:bg-sunken md:min-h-[32px]">
                  <span className={cn("h-2.5 w-2.5 rounded-sm", BAR[s])} aria-hidden /><span className="flex-1">{labelOf(s)}</span><span className="font-mono font-semibold">{n}</span>
                </Link></li>
              ))}
            </ul>
          </Card>
          <Card title={T.scope}>
            {d.scope.pct === null ? (
              <><p className="text-sm text-muted">{T.scopeEmpty}</p><Button asChild size="sm" className="mt-3"><Link to="/scope">{T.fillScope}</Link></Button></>
            ) : (
              <Link to="/scope" className="block">
                <div className="text-2xl font-semibold"><CountUp value={d.scope.pct} />%</div>
                <div className="mt-2 h-2 overflow-hidden rounded bg-sunken" role="img" aria-label={`${num(d.scope.pct, 0)}%`}><div className="h-full rounded bg-primary" style={{ width: `${d.scope.pct}%` }} /></div>
                <p className="mt-2 text-sm text-muted">{d.scope.verified} / {d.scope.total} {T.scopeHint}</p>
              </Link>
            )}
          </Card>
        </div>
        <Card title={T.recent} className="lg:col-span-12" actions={<span className="text-sm text-muted">{T.month}: {d.totals.protocolsThisMonth}</span>}>
          {d.recent.length ? (
            <ul className="divide-y divide-line/60">
              {d.recent.map((p: any) => (
                <li key={p.id}><Link to={`/protocols/${p.id}`} className="grid min-h-[44px] grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 rounded-lg px-2 py-2 hover:bg-sunken md:grid-cols-[130px_1fr_auto_130px_16px]">
                  <span className="font-mono text-xs text-muted">{p.code}</span>
                  <span className="order-3 col-span-2 min-w-0 truncate font-medium md:order-none md:col-span-1">{p.product || p.resultSymbol}</span>
                  <span className="order-4 col-span-2 font-mono md:order-none md:col-span-1">{p.result ? `${num(p.result.y, p.result.decimals)} ± ${num(p.result.U, p.result.decimals)} ${p.resultUnit}` : ""}</span>
                  <span className="justify-self-end md:justify-self-start"><StatusBadge code={p.status} /></span>
                  <ArrowRight className="hidden h-4 w-4 text-muted md:block" aria-hidden />
                </Link></li>
              ))}
            </ul>
          ) : <EmptyState title={T.noRecent} action={actions || undefined} />}
        </Card>
      </div>
    </Page>
  );
}
