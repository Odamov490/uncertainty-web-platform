import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { labelOf } from "../components/status";
import { Alert, Button, EmptyState, Page, Select, SkeletonRows } from "../components/ui/index";
import { t } from "../i18n/uz";
import { cn } from "../lib/cn";
import { date, today } from "../lib/format";
import { useApi } from "../lib/useApi";

const T = t.calendar;
interface Event { date: string; kind: string; title: string; link: string; state: string; planned: boolean }
const tone: Record<string, string> = {
  ACTIVE: "border-l-ok bg-ok-soft text-ok", DUE_SOON: "border-l-warn bg-warn-soft text-warn", EXPIRED: "border-l-bad bg-bad-soft text-bad", PLANNED: "border-l-muted/50 bg-sunken text-muted",
};
const pad = (n: number) => String(n).padStart(2, "0");

const Chip = ({ e }: { e: Event }) => (
  <Link to={e.link} title={`${e.kind}: ${e.title} (${labelOf(e.state)})`} className={cn("block truncate rounded border-l-[3px] px-1.5 py-0.5 text-xs font-medium hover:underline", tone[e.state])}>{e.title}</Link>
);

export default function CalendarPage() {
  const now = today();
  const [year, setYear] = useState(Number(now.slice(0, 4)));
  const [month, setMonth] = useState(Number(now.slice(5, 7)) - 1);
  const [view, setView] = useState<"month" | "year">("month");
  const [kind, setKind] = useState("");
  const { data, error } = useApi<Event[]>(`/calendar?year=${year}`);
  const kinds = useMemo(() => [...new Set((data ?? []).map((e) => e.kind))].sort(), [data]);
  const events = (data ?? []).filter((e) => !kind || e.kind === kind);
  const ofMonth = (m: number) => events.filter((e) => e.date.startsWith(`${year}-${pad(m + 1)}`));
  const step = (d: number) => {
    if (view === "year") return setYear(year + d);
    const next = new Date(Date.UTC(year, month + d, 1));
    setYear(next.getUTCFullYear());
    setMonth(next.getUTCMonth());
  };
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const current = ofMonth(month);

  return (
    <Page title={T.title} lead={T.lead}>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="icon" aria-label={T.prevMonth} onClick={() => step(-1)}><ChevronLeft className="h-4 w-4" /></Button>
        <div className="min-w-[140px] text-center text-base font-semibold" aria-live="polite">{view === "month" ? `${T.months[month]} ${year}` : year}</div>
        <Button size="icon" aria-label={T.nextMonth} onClick={() => step(1)}><ChevronRight className="h-4 w-4" /></Button>
        <Button size="sm" variant="ghost" onClick={() => { setYear(Number(now.slice(0, 4))); setMonth(Number(now.slice(5, 7)) - 1); }}>{T.todayBtn}</Button>
        <div className="flex rounded-lg border border-line p-0.5" role="group">
          {(["month", "year"] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn("min-h-[40px] rounded-md px-3 text-sm font-medium md:min-h-[32px]", view === v ? "bg-primary text-primary-ink" : "text-muted hover:text-ink")}>{T[v]}</button>)}
        </div>
        <Select aria-label={T.kind} className="w-auto max-w-full md:ml-auto" value={kind} onChange={(e) => setKind(e.target.value)} placeholder={`${T.kind}: ${t.common.all.toLowerCase()}`} options={kinds.map((k) => ({ value: k, label: k }))} />
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {(["ACTIVE", "DUE_SOON", "EXPIRED"] as const).map((s) => <span key={s} className="inline-flex items-center gap-1.5"><span className={cn("h-3 w-3 rounded border-l-[3px]", tone[s])} />{labelOf(s)}</span>)}
        <span className="inline-flex items-center gap-1.5"><span className={cn("h-3 w-3 rounded border-l-[3px]", tone.PLANNED)} />{T.planned}</span>
      </div>
      {error ? <Alert>{error}</Alert> : !data ? <SkeletonRows /> : view === "month" ? (
        <>
          <div className="hidden overflow-hidden rounded-xl border border-line bg-surface md:block">
            <div className="grid grid-cols-7 border-b border-line text-center text-xs font-medium text-muted">{T.weekdays.map((d) => <div key={d} className="py-2">{d}</div>)}</div>
            <div className="grid grid-cols-7">
              {Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => {
                const day = i - lead + 1;
                const iso = `${year}-${pad(month + 1)}-${pad(day)}`;
                const list = day >= 1 && day <= days ? current.filter((e) => e.date === iso) : [];
                return (
                  <div key={i} className={cn("min-h-[104px] border-b border-r border-line/60 p-1.5 [&:nth-child(7n)]:border-r-0", (day < 1 || day > days) && "bg-sunken/50")}>
                    {day >= 1 && day <= days && <div className={cn("mb-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs", iso === now ? "bg-primary font-bold text-primary-ink" : "text-muted")}>{day}</div>}
                    <div className="space-y-1">{list.slice(0, 4).map((e, j) => <Chip key={j} e={e} />)}{list.length > 4 && <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => setView("year")}>+{list.length - 4}</button>}</div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className={cn(current.length && "md:hidden")}>{current.length ? <EventList events={current} /> : <EmptyState title={T.empty} hint={T.emptyHint} />}</div>
        </>
      ) : events.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {T.months.map((name, m) => (
            <section key={name} className="rounded-xl border border-line bg-surface p-4">
              <h2 className="mb-2 flex items-center justify-between font-semibold"><button type="button" className="hover:underline" onClick={() => { setMonth(m); setView("month"); }}>{name}</button><span className="text-xs font-normal text-muted">{ofMonth(m).length || ""}</span></h2>
              {ofMonth(m).length ? <EventList events={ofMonth(m)} compact /> : <p className="text-sm text-muted">{T.empty}</p>}
            </section>
          ))}
        </div>
      ) : <EmptyState title={T.empty} hint={T.emptyHint} />}
    </Page>
  );
}

function EventList({ events, compact }: { events: Event[]; compact?: boolean }) {
  return (
    <ul className="space-y-1.5">
      {events.map((e, i) => (
        <li key={i}><Link to={e.link} className={cn("flex min-h-touch items-center gap-3 rounded-lg border-l-[3px] px-3 py-1.5 md:min-h-0", tone[e.state])}>
          <span className="shrink-0 font-mono text-xs">{compact ? e.date.slice(8) : date(e.date)}</span>
          <span className="min-w-0"><span className="block break-words text-sm font-medium">{e.title}</span><span className="block text-xs">{e.kind}{!e.planned && e.state !== "ACTIVE" && `, ${labelOf(e.state).toLowerCase()}`}</span></span>
        </Link></li>
      ))}
    </ul>
  );
}
