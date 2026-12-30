import { Moon, Sun } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { calculatePreset } from "@shared/index";
import { DecisionBanner } from "../components/ResultCard";
import { Logo, useTheme } from "../components/shell/AppShell";
import { Button } from "../components/ui/index";
import { useAuth } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { num } from "../lib/format";

const T = t.landing;
export default function LandingPage() {
  const { user } = useAuth();
  const { theme, toggle } = useTheme();
  const g = useMemo(() => calculatePreset("gost15588", "legacy"), []);
  return (
    <div className="mx-auto flex min-h-dvh max-w-[1120px] flex-col px-4 md:px-6">
      <header className="flex h-16 items-center justify-between">
        <Logo />
        <Button variant="ghost" size="icon" aria-label={theme === "dark" ? t.nav.light : t.nav.dark} onClick={toggle}>{theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}</Button>
      </header>
      <main className="flex-1 py-10 md:py-20">
        <div className="grid items-center gap-10 md:grid-cols-[1.1fr_1fr]">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight md:text-[2.75rem] md:leading-[1.1]">{T.title}</h1>
            <p className="mt-4 max-w-[52ch] text-base text-muted">{T.lead}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="primary"><Link to={user ? "/dashboard" : "/login"}>{T.enter}</Link></Button>
              <Button asChild><a href="/kalkulyator.html">{T.calculator}</a></Button>
            </div>
          </div>
          <figure className="rounded-xl border border-line bg-surface p-4 md:p-6">
            <figcaption className="text-sm text-muted">{T.sample}</figcaption>
            <div className="formula mt-1 text-sm">X = F·1000 / (l·b)</div>
            <div className="mt-4 font-mono text-2xl font-semibold">{num(g.y, 2)} ± {num(g.U, 2)} <span className="text-base font-normal text-muted">kPa</span></div>
            <div className="mb-4 mt-1 font-mono text-xs text-muted">u_c = {num(g.uC, 4)}, k = {num(g.k, 2)}</div>
            <DecisionBanner result={g} />
          </figure>
        </div>
        <dl className="mt-16 grid gap-x-10 gap-y-6 border-t border-line pt-8 sm:grid-cols-2">
          {T.items.map(([title, text]) => <div key={title}><dt className="text-base font-semibold">{title}</dt><dd className="mt-1 max-w-[56ch] text-sm text-muted">{text}</dd></div>)}
        </dl>
      </main>
    </div>
  );
}
