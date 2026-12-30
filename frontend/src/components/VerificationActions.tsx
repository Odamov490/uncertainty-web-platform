import { Ban, Check, Copy, MoreHorizontal, Pencil, Printer, Send, Undo2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth, useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { labelOf } from "./status";
import { Button, Menu, ask } from "./ui/index";

const T = t.calc;
/** Workflow of a verification document: submit, approve, return, cancel, copy, print. */
export function VerificationActions({ kind, record: r, onChange, approveBody, danger }: { kind: "equipment" | "method"; record: any; onChange: () => void; approveBody?: string; danger?: boolean }) {
  const can = useCan();
  const { user } = useAuth();
  const navigate = useNavigate();
  const base = `/verification/${kind}`;
  const own = r.performedById === user?.id;
  const run = async (action: string, reason = "") => {
    try {
      const x = await api.post(`/verifications/${kind}/${r.id}/${action}`, { reason });
      if (action === "duplicate") return navigate(`${base}/${x.id}/edit`);
      toast.success(labelOf(x.status));
      onChange();
    } catch (err: any) {
      toast.error(err.message);
    }
  };
  const confirm = async (action: string, a: Parameters<typeof ask>[0]) => {
    const reason = await ask(a);
    if (reason !== null) await run(action, reason);
  };
  return (
    <>
      {r.status === "DRAFT" && can.write && (own || can.review) && (
        <>
          <Button asChild><Link to={`${base}/${r.id}/edit`}><Pencil className="h-4 w-4" />{t.common.edit}</Link></Button>
          <Button variant="primary" icon={<Send className="h-4 w-4" />} onClick={() => run("submit")}>{t.actions.submit}</Button>
        </>
      )}
      {r.status === "REVIEW" && can.review && (
        <>
          <Button icon={<Undo2 className="h-4 w-4" />} onClick={() => run("reject")}>{t.actions.reject}</Button>
          <Button variant="primary" icon={<Check className="h-4 w-4" />} onClick={() => confirm("approve", { title: T.approveTitle, body: approveBody ?? T.approveBody, confirm: t.actions.approve, danger })}>{t.actions.approve}</Button>
        </>
      )}
      <Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>{t.common.print}</Button>
      <Menu trigger={<Button size="icon" className="md:h-10 md:w-10" aria-label={t.common.actions}><MoreHorizontal className="h-4 w-4" /></Button>} items={[
        { label: t.actions.duplicate, icon: <Copy />, hidden: !can.write, onSelect: () => run("duplicate") },
        { label: t.actions.cancelDoc, icon: <Ban />, danger: true, hidden: !can.review || r.status === "CANCELLED", onSelect: () => confirm("cancel", { title: T.cancelTitle, body: T.cancelBody, reason: T.reason, confirm: t.actions.cancelDoc, danger: true }) },
      ]} />
    </>
  );
}
