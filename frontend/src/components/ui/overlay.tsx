import * as D from "@radix-ui/react-dialog";
import * as M from "@radix-ui/react-dropdown-menu";
import * as T from "@radix-ui/react-tabs";
import * as Tip from "@radix-ui/react-tooltip";
import { X } from "lucide-react";
import React, { useEffect, useState } from "react";
import { t } from "../../i18n/uz";
import { cn } from "../../lib/cn";
import { Button, Field, Textarea } from "./primitives";

/** Centered window; a bottom sheet on phones. */
export function Dialog({ open, onClose, title, description, children, footer, size = "md" }: {
  open: boolean; onClose: () => void; title: string; description?: string; children?: React.ReactNode; footer?: React.ReactNode; size?: "sm" | "md" | "lg";
}) {
  const width = { sm: "md:max-w-md", md: "md:max-w-2xl", lg: "md:max-w-4xl" }[size];
  return (
    <D.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-black/50 print:hidden" />
        <D.Content
          {...(description ? {} : { "aria-describedby": undefined })}
          // A click outside must not throw away a half-filled form.
          onPointerDownOutside={(e) => e.preventDefault()}
          className={cn("fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-2xl bg-surface shadow-xl md:inset-x-4 md:bottom-auto md:top-1/2 md:mx-auto md:max-h-[88dvh] md:-translate-y-1/2 md:rounded-2xl print:hidden", width)}
        >
          <div className="flex items-start justify-between gap-4 px-4 pb-2 pt-4 md:px-6 md:pt-6">
            <div>
              <D.Title className="text-lg font-semibold">{title}</D.Title>
              {description && <D.Description className="mt-1 text-sm text-muted">{description}</D.Description>}
            </div>
            <D.Close asChild><Button variant="ghost" size="icon" aria-label={t.common.close}><X className="h-5 w-5" /></Button></D.Close>
          </div>
          <div className="scroll-thin flex-1 overflow-y-auto px-4 py-2 md:px-6">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 px-4 pb-4 pt-2 md:px-6 md:pb-6">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

// ------------------------------------------------------------- confirmation
interface Ask {
  title: string;
  body?: string;
  confirm: string;
  danger?: boolean;
  /** Label of a mandatory reason field. */
  reason?: string;
}
let show: ((ask: Ask, done: (v: string | null) => void) => void) | null = null;
/** Resolves to the reason ("" when none was asked) or null when cancelled. */
export const ask = (a: Ask) => new Promise<string | null>((resolve) => (show ? show(a, resolve) : resolve(null)));

export function ConfirmHost() {
  const [state, setState] = useState<{ ask: Ask; done: (v: string | null) => void } | null>(null);
  const [reason, setReason] = useState("");
  useEffect(() => {
    show = (a, done) => {
      setReason("");
      setState({ ask: a, done });
    };
    return () => {
      show = null;
    };
  }, []);
  const finish = (v: string | null) => {
    state?.done(v);
    setState(null);
  };
  const a = state?.ask;
  const missing = Boolean(a?.reason) && reason.trim().length < 3;
  return (
    <Dialog
      open={Boolean(state)}
      onClose={() => finish(null)}
      size="sm"
      title={a?.title ?? ""}
      description={a?.body}
      footer={
        <>
          <Button onClick={() => finish(null)}>{t.common.cancel}</Button>
          <Button variant={a?.danger ? "danger" : "primary"} disabled={missing} onClick={() => finish(reason.trim())}>{a?.confirm}</Button>
        </>
      }
    >
      {a?.reason && (
        <Field label={a.reason} required hint={t.common.reasonHint}>
          <Textarea autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      )}
    </Dialog>
  );
}

// --------------------------------------------------------------------- menu
export type MenuItem = { label: string; icon?: React.ReactNode; onSelect: () => void; danger?: boolean; hidden?: boolean };
export function Menu({ trigger, items }: { trigger: React.ReactNode; items: MenuItem[] }) {
  const shown = items.filter((i) => !i.hidden);
  if (!shown.length) return null;
  return (
    <M.Root modal={false}>
      <M.Trigger asChild>{trigger}</M.Trigger>
      <M.Portal>
        <M.Content align="end" sideOffset={4} className="z-50 min-w-[200px] rounded-xl border border-line bg-surface p-1 shadow-lg print:hidden">
          {shown.map((i) => (
            <M.Item
              key={i.label}
              onSelect={i.onSelect}
              className={cn("flex min-h-touch cursor-pointer items-center gap-2 rounded-lg px-3 text-sm outline-none data-[highlighted]:bg-sunken md:min-h-[36px] [&_svg]:h-4 [&_svg]:w-4", i.danger && "text-bad")}
            >
              {i.icon}
              {i.label}
            </M.Item>
          ))}
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}

// ------------------------------------------------------------------ tooltip
export const TooltipProvider = ({ children }: { children: React.ReactNode }) => <Tip.Provider delayDuration={200}>{children}</Tip.Provider>;
/** Also opens on tap and keyboard focus, so it works without a mouse. */
export function Tooltip({ content, children }: { content: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Tip.Root open={open} onOpenChange={setOpen}>
      <Tip.Trigger asChild>
        <button type="button" onClick={() => setOpen(true)} className="cursor-help text-left underline decoration-muted/50 decoration-dotted underline-offset-4">{children}</button>
      </Tip.Trigger>
      <Tip.Portal>
        <Tip.Content sideOffset={6} collisionPadding={8} className="z-50 max-w-[320px] rounded-lg bg-ink px-3 py-2 text-sm text-surface shadow-lg print:hidden">{content}</Tip.Content>
      </Tip.Portal>
    </Tip.Root>
  );
}

// --------------------------------------------------------------------- tabs
export function Tabs({ tabs, value, onChange, defaultValue }: {
  tabs: Array<{ value: string; label: string; count?: number; content: React.ReactNode; hidden?: boolean }>;
  value?: string; onChange?: (v: string) => void; defaultValue?: string;
}) {
  const shown = tabs.filter((x) => !x.hidden);
  return (
    <T.Root value={value} onValueChange={onChange} defaultValue={defaultValue ?? shown[0]?.value}>
      <T.List className="scroll-thin flex gap-1 overflow-x-auto border-b border-line">
        {shown.map((x) => (
          <T.Trigger
            key={x.value}
            value={x.value}
            className="-mb-px flex min-h-touch items-center gap-2 whitespace-nowrap border-b-2 border-transparent px-3 text-sm font-medium text-muted transition-colors hover:text-ink data-[state=active]:border-primary data-[state=active]:text-ink md:min-h-[40px]"
          >
            {x.label}
            {x.count !== undefined && <span className="rounded bg-sunken px-1.5 text-xs">{x.count}</span>}
          </T.Trigger>
        ))}
      </T.List>
      {shown.map((x) => <T.Content key={x.value} value={x.value} className="pt-4 focus-visible:outline-none">{x.content}</T.Content>)}
    </T.Root>
  );
}
