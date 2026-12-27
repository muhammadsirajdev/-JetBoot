import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

export function Legend() {
  return (
    <div className="flex gap-4 text-xs text-muted">
      <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-sm bg-ai" />AI</span>
      <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-sm bg-team" />Team</span>
    </div>
  );
}

/** JetBoot's signature view: how much the AI took on, and how much reached a person. */
export function AnsweredBar({ ai, team }: { ai: number; team: number }) {
  const total = ai + team;
  const aiShare = total ? Math.round((ai / total) * 100) : 0;
  const sides = [
    { key: "ai", name: "Answered by AI", count: ai, share: aiShare, color: "bg-ai", align: "" },
    { key: "team", name: "Handled by your team", count: team, share: total ? 100 - aiShare : 0, color: "bg-team", align: "text-right" },
  ];
  return (
    <div>
      <div className="flex justify-between gap-6">
        {sides.map((s) => (
          <div key={s.key} className={s.align}>
            <p className="text-3xl font-semibold tracking-tight tabular-nums">{s.share}%</p>
            <p className="mt-0.5 text-control text-muted">{s.name}, {formatNumber(s.count)}</p>
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-3 flex h-4 gap-0.5 overflow-hidden rounded">
        {total === 0 && <div className="flex-1 bg-sunken" />}
        {sides.map((s) => s.count > 0 && <div key={s.key} className={cn("min-w-1", s.color)} style={{ flexGrow: s.count, flexBasis: 0 }} />)}
      </div>
    </div>
  );
}

export function Change({ current, previous, days }: { current: number; previous: number; days: number }) {
  if (previous === 0) return <>No earlier data to compare</>;
  const pct = Math.round(((current - previous) / previous) * 100);
  return <>{pct === 0 ? "Same as" : `${Math.abs(pct)}% ${pct > 0 ? "more" : "less"} than`} the {days} days before</>;
}

export function Figures({ items }: { items: { label: string; value: ReactNode; note?: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col bg-surface px-5 py-4">
          <dt className="text-control text-muted">{item.label}</dt>
          <dd className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{item.value}</dd>
          {item.note && <dd className="mt-0.5 text-xs text-faint">{item.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Horizontal bars for comparing a few named amounts. */
export function BarList({ items }: { items: { label: string; value: number; color?: string }[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.label}>
          <div className="flex justify-between gap-4 text-control">
            <span className="min-w-0 truncate" title={item.label}>{item.label}</span>
            <span className="font-medium tabular-nums">{formatNumber(item.value)}</span>
          </div>
          <div aria-hidden className="mt-1 h-1.5 rounded-sm bg-sunken">
            <div className={cn("h-full rounded-sm", item.color ?? "bg-muted")} style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
