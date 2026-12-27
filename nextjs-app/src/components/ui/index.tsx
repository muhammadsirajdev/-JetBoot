import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

// ── Buttons ────────────────────────────────────────────────────

const buttonVariants = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-sunken",
  ghost: "text-muted hover:bg-sunken hover:text-ink",
  danger: "bg-bad text-white hover:brightness-90 dark:text-[#13212b]",
};
const buttonSizes = { sm: "h-8 px-3", md: "h-9 px-4", icon: "size-8" };

type ButtonStyle = { variant?: keyof typeof buttonVariants; size?: keyof typeof buttonSizes };

export function buttonClass({ variant = "secondary", size = "md" }: ButtonStyle = {}, className?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-control font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50",
    buttonVariants[variant],
    buttonSizes[size],
    className
  );
}

export function Button({ variant, size, className, type = "button", ...props }: ComponentProps<"button"> & ButtonStyle) {
  return <button type={type} className={buttonClass({ variant, size }, className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & ButtonStyle) {
  return <Link className={buttonClass({ variant, size }, className)} {...props} />;
}

// ── Forms ──────────────────────────────────────────────────────

export const inputClass =
  "w-full rounded-md border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-faint transition-colors hover:border-faint focus:border-focus focus:outline-2 focus:-outline-offset-1 focus:outline-focus disabled:opacity-60";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(inputClass, "h-9", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(inputClass, "py-2", className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(inputClass, "h-9 w-auto pr-8", className)} {...props} />;
}

export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-control font-medium text-ink">{label}</label>
      {children}
      {hint && <p id={`${htmlFor}-hint`} className="text-xs text-faint">{hint}</p>}
    </div>
  );
}

// ── Status ─────────────────────────────────────────────────────

const tones = {
  neutral: "bg-sunken text-muted",
  ai: "bg-ai-soft text-ai-ink",
  team: "bg-team-soft text-team-ink",
  good: "bg-good-soft text-good-ink",
  warn: "bg-warn-soft text-warn-ink",
  bad: "bg-bad-soft text-bad-ink",
};
const dots = { neutral: "bg-faint", ai: "bg-ai", team: "bg-team", good: "bg-good", warn: "bg-warn", bad: "bg-bad" };
export type Tone = keyof typeof tones;

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cn("inline-flex h-5 items-center rounded px-1.5 text-xs font-medium whitespace-nowrap", tones[tone])}>
      {children}
    </span>
  );
}

export function StatusDot({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 text-control whitespace-nowrap text-muted">
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", dots[tone])} />
      {children}
    </span>
  );
}

/** Who answered a conversation. The only place this colour pair is defined for text. */
export function HandlerBadge({ type }: { type: "BOT" | "LIVE" }) {
  return type === "BOT" ? <Badge tone="ai">AI</Badge> : <Badge tone="team">Team</Badge>;
}

export function Callout({ tone = "neutral", title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  return (
    <div role={tone === "bad" ? "alert" : undefined} className={cn("rounded-md px-3.5 py-2.5 text-control", tones[tone])}>
      {title && <p className="font-semibold">{title}</p>}
      <div>{children}</div>
    </div>
  );
}

// ── Layout ─────────────────────────────────────────────────────

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-6xl space-y-7 px-4 py-6 sm:px-8 sm:py-8", className)}>{children}</div>;
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-title font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 max-w-[65ch] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({ title, description, actions, children, className, flush }: {
  title?: string; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string;
  /** Lets tables and lists run edge to edge. */
  flush?: boolean;
}) {
  return (
    <section className={cn("min-w-0 rounded-lg border border-line bg-surface", className)}>
      {title && (
        <div className={cn("flex items-start justify-between gap-4 px-5 pt-4", flush && "pb-3")}>
          <div>
            <h2 className="text-heading font-semibold">{title}</h2>
            {description && <p className="text-control text-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={cn(!flush && "p-5", !flush && title && "pt-4")}>{children}</div>
    </section>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <p className="text-heading font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-[48ch] text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export const linkClass = "font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink";

/** Links styled as a segmented control, for views that live in the URL. */
export function SegmentedLinks({ label, items }: { label: string; items: { href: string; label: string; active: boolean }[] }) {
  return (
    <nav aria-label={label} className="inline-flex rounded-md border border-line-strong bg-surface p-0.5">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          scroll={false}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "rounded px-3 py-1 text-control font-medium transition-colors",
            item.active ? "bg-sunken text-ink" : "text-muted hover:text-ink"
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export const thClass = "px-5 py-2 text-left text-xs font-medium text-faint whitespace-nowrap";
export const tdClass = "px-5 py-3 align-middle";
