import { Link } from "react-router-dom";
import { t } from "../i18n/uz";
import { Alert } from "./ui/index";

/** Notices from the server; none of them stops the work. */
export function Warnings({ items }: { items?: Array<{ code: string; message: string; link?: string }> }) {
  if (!items?.length) return null;
  return (
    <Alert tone="warn" title={t.calc.warnings}>
      <ul className="mt-1 space-y-1">{items.map((w, i) => <li key={i}>{w.link ? <Link to={w.link} className="underline decoration-current/40 underline-offset-2 hover:decoration-current">{w.message}</Link> : w.message}</li>)}</ul>
    </Alert>
  );
}
