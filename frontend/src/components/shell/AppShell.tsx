import { AnimatePresence, motion } from "framer-motion";
import {
  Bell, BookOpenCheck, Calculator, CalendarClock, ChartLine, ChevronDown, ChevronsLeft, ChevronsRight, FileBarChart, FlaskConical, Gauge,
  Home, Building2, LogOut, Menu as MenuIcon, Moon, Scale, Settings, ShieldCheck, Sun, TriangleAlert, UserCheck, UserRound, X,
} from "lucide-react";
import React, { Suspense, useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth, useCan } from "../../context/AuthContext";
import { t } from "../../i18n/uz";
import { api } from "../../lib/api";
import { cn } from "../../lib/cn";
import { dateTime } from "../../lib/format";
import { useApi } from "../../lib/useApi";
import { Button, Menu, SkeletonRows } from "../ui/index";

type Item = { to: string; label: string };
type Group = { icon: typeof Home; label: string; to?: string; items?: Item[] };
const n = t.nav;
const GROUPS: Group[] = [
  { icon: Home, label: n.dashboard, to: "/dashboard" },
  { icon: Calculator, label: n.calc, items: [{ to: "/protocols/new", label: n.newCalc }, { to: "/protocols", label: n.protocols }] },
  { icon: ShieldCheck, label: n.verification, items: [{ to: "/verification/equipment", label: n.eqVerification }, { to: "/verification/method", label: n.meVerification }, { to: "/verification/control-charts", label: n.controlCharts }] },
  { icon: Gauge, label: n.equipment, items: [{ to: "/equipment", label: n.registry }, { to: "/confirmations", label: n.confirmations }, { to: "/calendar", label: n.calendar }] },
  { icon: Scale, label: n.materials, to: "/reference-materials" },
  { icon: FlaskConical, label: n.methods, items: [{ to: "/methods", label: n.methodRegistry }, { to: "/budgets", label: n.budgets }, { to: "/scope", label: n.scope }] },
  { icon: ChartLine, label: n.control, items: [{ to: "/qc-plan", label: n.qcPlan }, { to: "/proficiency", label: n.proficiency }, { to: "/environment", label: n.environment }] },
  { icon: TriangleAlert, label: n.nonconformities, to: "/nonconformities" },
  { icon: UserCheck, label: n.authorizations, to: "/authorizations" },
  { icon: BookOpenCheck, label: n.documents, to: "/normative-documents" },
  { icon: FileBarChart, label: n.reports, to: "/reports" },
];

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 font-semibold">
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden className="shrink-0">
        <rect width="32" height="32" rx="8" className="fill-primary" />
        <path d="M9 11h14M16 5v12M9 24h14" className="stroke-primary-ink" strokeWidth="3" />
      </svg>
      {!compact && <span className="text-sm leading-tight">{t.appName}</span>}
    </span>
  );
}

export function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || "light");
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("theme", next);
    setTheme(next);
  };
  return { theme, toggle };
}

/** The longest matching path wins, so /protocols/new does not also light up /protocols. */
function useActive() {
  const { pathname } = useLocation();
  const all = GROUPS.flatMap((g) => [g.to, ...(g.items ?? []).map((i) => i.to)]).filter((x): x is string => Boolean(x));
  return all.filter((p) => pathname === p || pathname.startsWith(`${p}/`)).sort((a, b) => b.length - a.length)[0];
}

function Nav({ compact, onNavigate, onExpand }: { compact?: boolean; onNavigate?: () => void; onExpand?: () => void }) {
  const active = useActive();
  const can = useCan();
  const { user } = useAuth();
  const [open, setOpen] = useState<string | null>(() => GROUPS.find((g) => g.items?.some((i) => i.to === active))?.label ?? null);
  useEffect(() => {
    const group = GROUPS.find((g) => g.items?.some((i) => i.to === active));
    if (group) setOpen(group.label);
  }, [active]);
  const row = "flex w-full min-h-touch items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors md:min-h-[40px]";
  const single = (g: { icon: typeof Home; label: string; to: string }) => {
    const on = active === g.to || (g.to.startsWith("/settings") && location.pathname.startsWith("/settings")) || location.pathname === g.to;
    return (
      <NavLink key={g.to} to={g.to} onClick={onNavigate} title={compact ? g.label : undefined} aria-label={compact ? g.label : undefined} className={cn(row, on ? "bg-primary-soft text-primary" : "text-muted hover:bg-sunken hover:text-ink", compact && "justify-center px-0")}>
        <g.icon className="h-5 w-5 shrink-0" aria-hidden />
        {!compact && g.label}
      </NavLink>
    );
  };
  return (
    <nav aria-label={n.menu} className="space-y-1">
      {GROUPS.map((g) => {
        if (g.to) return single({ ...g, to: g.to });
        const current = g.items!.some((i) => i.to === active);
        const expanded = !compact && open === g.label;
        return (
          <div key={g.label}>
            <button
              type="button"
              aria-expanded={expanded}
              title={compact ? g.label : undefined}
              aria-label={g.label}
              onClick={() => {
                if (compact) onExpand?.();
                setOpen(expanded ? null : g.label);
              }}
              className={cn(row, current ? "text-primary" : "text-muted hover:bg-sunken hover:text-ink", compact && "justify-center px-0", compact && current && "bg-primary-soft")}
            >
              <g.icon className="h-5 w-5 shrink-0" aria-hidden />
              {!compact && <><span className="flex-1 text-left">{g.label}</span><ChevronDown className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")} aria-hidden /></>}
            </button>
            <AnimatePresence initial={false}>
              {expanded && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18 }} className="overflow-hidden">
                  <div className="ml-[22px] border-l border-line py-1 pl-3">
                    {g.items!.map((i) => (
                      <Link key={i.to} to={i.to} onClick={onNavigate} aria-current={active === i.to ? "page" : undefined} className={cn("flex min-h-touch items-center rounded-lg px-3 text-sm transition-colors md:min-h-[36px]", active === i.to ? "bg-primary-soft font-medium text-primary" : "text-muted hover:bg-sunken hover:text-ink")}>{i.label}</Link>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
      {can.review && single({ icon: Settings, label: n.settings, to: "/settings" })}
      {user?.isPlatformAdmin && single({ icon: Building2, label: n.platform, to: "/platform" })}
    </nav>
  );
}

function Notifications() {
  const { data, reload } = useApi<{ items: any[]; unread: number }>("/notifications");
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
    reload();
  }, [pathname]);
  useEffect(() => {
    const timer = window.setInterval(() => document.visibilityState === "visible" && reload(), 120000);
    return () => window.clearInterval(timer);
  }, [reload]);
  const read = async (id?: string) => {
    await api.post("/notifications/read", { id }).catch(() => undefined);
    reload();
  };
  return (
    <div className="relative" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <Button variant="ghost" size="icon" aria-expanded={open} aria-label={`${n.notifications}: ${data?.unread ?? 0}`} onClick={() => setOpen(!open)}>
        <Bell className="h-5 w-5" />
        {Boolean(data?.unread) && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-bad px-1 text-[10px] font-bold text-surface">{data!.unread > 99 ? "99+" : data!.unread}</span>}
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden />
          <div className="fixed inset-x-2 top-16 z-40 max-h-[70dvh] overflow-y-auto rounded-xl border border-line bg-surface shadow-lg md:absolute md:inset-x-auto md:right-0 md:top-11 md:w-96">
            <div className="sticky top-0 flex items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2">
              <span className="font-semibold">{n.notifications}</span>
              {Boolean(data?.unread) && <Button variant="link" size="sm" onClick={() => read()}>{n.readAll}</Button>}
            </div>
            {!data?.items.length ? <p className="p-6 text-center text-sm text-muted">{n.noNotifications}</p> : (
              <ul>
                {data.items.map((x) => (
                  <li key={x.id}>
                    <button type="button" className="flex w-full gap-3 border-b border-line/60 px-4 py-3 text-left hover:bg-sunken" onClick={() => { if (!x.readAt) read(x.id); setOpen(false); if (x.link) navigate(x.link); }}>
                      <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", x.readAt ? "bg-transparent" : "bg-primary")} aria-hidden />
                      <span className="min-w-0">
                        <span className={cn("block text-sm", !x.readAt && "font-semibold")}>{x.title}</span>
                        {x.body && <span className="block text-sm text-muted">{x.body}</span>}
                        <span className="block text-xs text-muted">{dateTime(x.createdAt)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { theme, toggle } = useTheme();
  const [compact, setCompact] = useState(() => localStorage.getItem("nav") === "compact");
  const [mobile, setMobile] = useState(false);
  const fold = (v: boolean) => {
    setCompact(v);
    localStorage.setItem("nav", v ? "compact" : "full");
  };
  useEffect(() => {
    // Newer browsers return a promise here; an effect must not return it.
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-dvh md:flex print:block">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-ink">{t.common.skip}</a>
      <aside className={cn("sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface transition-[width] md:flex print:!hidden", compact ? "w-[68px]" : "w-64")}>
        <Link to="/dashboard" className={cn("flex h-14 items-center px-4", compact && "justify-center px-0")}><Logo compact={compact} /></Link>
        <div className="scroll-thin flex-1 overflow-y-auto px-2 py-2"><Nav compact={compact} onExpand={() => fold(false)} /></div>
        <button type="button" onClick={() => fold(!compact)} aria-label={compact ? n.expand : n.collapse} className="flex h-11 items-center justify-center border-t border-line text-muted hover:bg-sunken">
          {compact ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
        </button>
      </aside>

      <AnimatePresence>
        {mobile && (
          <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal aria-label={n.menu}>
            <motion.div className="absolute inset-0 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobile(false)} />
            <motion.div initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ duration: 0.2 }} className="absolute inset-y-0 left-0 flex w-[min(320px,88vw)] flex-col bg-surface">
              <div className="flex h-14 items-center justify-between px-4"><Logo /><Button variant="ghost" size="icon" aria-label={t.common.close} onClick={() => setMobile(false)}><X className="h-5 w-5" /></Button></div>
              <div className="flex-1 overflow-y-auto px-2 pb-6"><Nav onNavigate={() => setMobile(false)} /></div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-surface/95 px-2 backdrop-blur md:px-6 print:hidden">
          <Button variant="ghost" size="icon" className="md:hidden" aria-label={n.menu} onClick={() => setMobile(true)}><MenuIcon className="h-5 w-5" /></Button>
          <div className="min-w-0 flex-1 truncate text-sm font-medium">{user?.laboratory.name}</div>
          <Button variant="ghost" size="icon" aria-label={theme === "dark" ? n.light : n.dark} onClick={toggle}>{theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}</Button>
          <Notifications />
          <Menu
            trigger={
              <Button variant="ghost" size="sm" className="max-w-[200px]">
                <UserRound className="h-5 w-5" />
                <span className="hidden min-w-0 text-left leading-tight md:block"><span className="block truncate">{user?.fullName}</span><span className="block text-xs font-normal text-muted">{t.roles[user?.role ?? ""]}</span></span>
              </Button>
            }
            items={[
              { label: n.profile, icon: <UserRound />, onSelect: () => navigate("/profile") },
              { label: n.calendar, icon: <CalendarClock />, onSelect: () => navigate("/calendar") },
              { label: n.logout, icon: <LogOut />, onSelect: () => logout().then(() => navigate("/login")) },
            ]}
          />
        </header>
        <main id="main" tabIndex={-1} className="focus:outline-none">
          <Suspense fallback={<div className="mx-auto max-w-[1280px] p-6"><SkeletonRows /></div>}>
            <motion.div key={pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>{children}</motion.div>
          </Suspense>
        </main>
      </div>
    </div>
  );
}
