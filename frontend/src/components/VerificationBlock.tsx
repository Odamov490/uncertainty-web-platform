import { AnimatePresence, motion } from "framer-motion";
import React from "react";
import { t } from "../i18n/uz";
import { cn } from "../lib/cn";
import { StatusBadge } from "./status";

/** One block of a method verification; switched off blocks are not evaluated and not stored. */
export function VerificationBlock({ code, title, enabled = true, onToggle, status, children }: { code: string; title: string; enabled?: boolean; onToggle?: (on: boolean) => void; status?: string | null; children: React.ReactNode }) {
  const head = <><span className="font-mono text-xs text-muted">{code}</span><span className="text-base font-semibold">{title}</span></>;
  return (
    <section className={cn("rounded-xl border border-line", enabled ? "bg-surface" : "bg-transparent")}>
      <header className="flex min-h-[56px] flex-wrap items-center justify-between gap-2 px-4 md:px-6">
        {onToggle ? (
          <label className="flex min-h-touch flex-1 cursor-pointer items-center gap-3">
            <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--primary))]" checked={enabled} onChange={(e) => onToggle(e.target.checked)} aria-label={`${t.verification.enable}: ${title}`} />
            {head}
          </label>
        ) : <div className="flex items-center gap-3">{head}</div>}
        {enabled && status && <StatusBadge code={status} />}
      </header>
      <AnimatePresence initial={false}>
        {enabled && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
            <div className="space-y-4 px-4 pb-4 md:px-6 md:pb-6">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
