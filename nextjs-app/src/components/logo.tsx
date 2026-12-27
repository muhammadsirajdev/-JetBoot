import { cn } from "@/lib/cn";

/** A speech bubble that points forward. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-6 shrink-0", className)}>
      <path d="M2 4.5h13.2L22 11.2 15.2 18H8.4L3.6 21.8V18H2z" fill="currentColor" />
      <circle cx="7" cy="11.2" r="1.7" fill="var(--ai)" stroke="var(--canvas)" strokeWidth="1" />
      <circle cx="13" cy="11.2" r="1.7" fill="var(--team)" stroke="var(--canvas)" strokeWidth="1" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-heading font-semibold tracking-tight">
      <LogoMark /> JetBoot
    </span>
  );
}
