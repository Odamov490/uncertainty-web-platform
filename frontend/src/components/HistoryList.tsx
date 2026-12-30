import { t } from "../i18n/uz";
import { dateTime } from "../lib/format";

/** Audit trail: what happened, who did it, when, and the reason if one was given. */
export function HistoryList({ items }: { items: any[] }) {
  if (!items.length) return <p className="text-sm text-muted">{t.equipment.noHistory}</p>;
  return (
    <ol className="space-y-3 border-l border-line pl-4">
      {items.map((h) => (
        <li key={h.id} className="relative">
          <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary ring-4 ring-surface" aria-hidden />
          <div className="text-sm"><span className="font-medium">{t.audit.actions[h.action] ?? h.action}</span>{h.entityType && <span className="text-muted">, {(t.audit.entities[h.entityType] ?? h.entityType).toLowerCase()}</span>}{h.details?.number && <span className="font-mono"> {h.details.number}</span>}</div>
          {h.details?.reason && <div className="text-sm text-muted">{h.details.reason}</div>}
          <div className="text-xs text-muted">{dateTime(h.createdAt)}, {h.user?.fullName ?? t.audit.system}</div>
        </li>
      ))}
    </ol>
  );
}
