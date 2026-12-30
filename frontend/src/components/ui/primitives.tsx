import { Slot } from "@radix-ui/react-slot";
import { type VariantProps, cva } from "class-variance-authority";
import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle } from "lucide-react";
import React, { forwardRef, useId } from "react";
import { cn } from "../../lib/cn";

const button = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap select-none transition-colors disabled:opacity-50 disabled:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-ink hover:bg-primary/90",
        secondary: "border border-line bg-surface text-ink hover:bg-sunken",
        ghost: "text-ink hover:bg-sunken",
        danger: "border border-bad/40 bg-surface text-bad hover:bg-bad-soft",
        link: "text-primary underline-offset-4 hover:underline !px-0",
      },
      size: {
        md: "min-h-touch md:min-h-[40px] px-4 text-sm",
        sm: "min-h-touch md:min-h-[32px] px-3 text-sm",
        icon: "h-11 w-11 md:h-9 md:w-9",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  }
);
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof button> {
  asChild?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, loading, icon, children, disabled, type = "button", ...props }, ref) => {
    if (asChild) return <Slot ref={ref} className={cn(button({ variant, size }), className)} {...props}>{children}</Slot>;
    return (
      <button ref={ref} type={type} disabled={disabled || loading} className={cn(button({ variant, size }), className)} {...props}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

export const inputStyle =
  "w-full min-h-touch md:min-h-[40px] rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted/80 transition-colors hover:border-muted/60 focus-visible:outline-offset-0 disabled:bg-sunken disabled:text-muted aria-[invalid=true]:border-bad";

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn(inputStyle, className)} {...p} />
));
Input.displayName = "Input";
export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea ref={ref} rows={3} className={cn(inputStyle, "py-2 leading-5", className)} {...p} />
));
Textarea.displayName = "Textarea";
export type Option = { value: string; label: string; disabled?: boolean };
export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement> & { options?: Option[]; placeholder?: string }>(
  ({ className, options, placeholder, children, ...p }, ref) => (
    <select ref={ref} className={cn(inputStyle, "pr-8", className)} {...p}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options?.map((o) => <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>)}
      {children}
    </select>
  )
);
Select.displayName = "Select";
export function Checkbox({ label, className, ...p }: { label: React.ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={cn("inline-flex min-h-touch md:min-h-[32px] items-center gap-2 text-sm", p.disabled ? "text-muted" : "cursor-pointer", className)}>
      <input type="checkbox" className="h-5 w-5 md:h-4 md:w-4 accent-[rgb(var(--primary))]" {...p} />
      {label}
    </label>
  );
}

/** Label, hint and error around one control; ids are connected for screen readers. */
export function Field({ label, hint, error, required, className, children }: {
  label: string; hint?: React.ReactNode; error?: string; required?: boolean; className?: string; children: React.ReactElement<any>;
}) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">
        {label}
        {required && <span className="text-bad"> *</span>}
      </label>
      {React.cloneElement(children, { id, "aria-invalid": error ? true : undefined, "aria-describedby": note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={cn("mt-1 text-xs", error ? "text-bad" : "text-muted")}>{note}</p>}
    </div>
  );
}

export function Card({ title, actions, children, className, bodyClassName, id }: {
  title?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode; className?: string; bodyClassName?: string; id?: string;
}) {
  return (
    <section id={id} className={cn("rounded-xl border border-line bg-surface", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 md:px-6">
          <h2 className="text-base font-semibold">{title}</h2>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn("p-4 md:px-6", bodyClassName)}>{children}</div>
    </section>
  );
}

const tones = {
  neutral: "bg-sunken text-muted",
  info: "bg-primary-soft text-primary",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
} as const;
export type Tone = keyof typeof tones;
export function Badge({ tone = "neutral", icon, children, className }: { tone?: Tone; icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold [&_svg]:h-3.5 [&_svg]:w-3.5", tones[tone], className)}>
      {icon}
      {children}
    </span>
  );
}

const alertIcon = { info: Info, ok: CheckCircle2, warn: AlertTriangle, bad: XCircle };
export function Alert({ tone = "bad", title, children, className, action }: {
  tone?: "info" | "ok" | "warn" | "bad"; title?: React.ReactNode; children?: React.ReactNode; className?: string; action?: React.ReactNode;
}) {
  if (!title && !children) return null;
  const Icon = alertIcon[tone];
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={cn("flex flex-wrap items-start gap-3 rounded-lg px-4 py-3 text-sm", tones[tone], className)}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-[180px] flex-1">
        {title && <div className="font-semibold">{title}</div>}
        {children}
      </div>
      {action}
    </div>
  );
}

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn("animate-pulse rounded-lg bg-sunken", className)} />;
export const SkeletonRows = ({ rows = 5 }: { rows?: number }) => (
  <div className="space-y-2" aria-busy="true">{Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>
);

/** Says what will appear here and offers the next step. */
export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
      <svg width="72" height="56" viewBox="0 0 72 56" fill="none" aria-hidden className="text-line">
        <rect x="8" y="6" width="56" height="44" rx="6" stroke="currentColor" strokeWidth="2" />
        <path d="M8 18h56M20 30h32M20 39h20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <div className="text-base font-semibold">{title}</div>
      {hint && <p className="max-w-[48ch] text-sm text-muted">{hint}</p>}
      {action}
    </div>
  );
}

/** Same frame on every screen: title and actions, then content. */
export function Page({ title, lead, actions, children, wide }: { title: React.ReactNode; lead?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode; wide?: boolean }) {
  return (
    <div className={cn("mx-auto space-y-4 px-4 py-6 md:px-6 print:hidden", wide ? "max-w-[1600px]" : "max-w-[1280px]")}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {lead && <div className="mt-1 max-w-[72ch] text-sm text-muted">{lead}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

/** Definition list used on passports and documents. */
export function Facts({ items, className }: { items: Array<[string, React.ReactNode]>; className?: string }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-3 sm:grid-cols-2", className)}>
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-muted">{k}</dt>
          <dd className="break-words text-sm font-medium">{v === "" || v === null || v === undefined ? "—" : v}</dd>
        </div>
      ))}
    </dl>
  );
}
