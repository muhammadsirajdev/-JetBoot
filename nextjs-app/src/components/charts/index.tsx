"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatHour, formatNumber } from "@/lib/format";

const tick = { fontSize: 12, fill: "var(--faint)" };
const grid = <CartesianGrid vertical={false} stroke="var(--line)" />;
const margin = { top: 8, right: 8, left: -20, bottom: 0 };
const yAxis = <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} tickFormatter={formatNumber} />;

type TooltipProps = {
  active?: boolean;
  label?: string | number;
  payload?: { name?: string | number; value?: unknown; color?: string }[];
};

function ChartTooltip({ active, payload, label, formatLabel }: TooltipProps & { formatLabel?: (l: string | number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-line-strong bg-surface px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium">{formatLabel && label !== undefined ? formatLabel(label) : label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-muted">
          <span aria-hidden className="size-2 rounded-sm" style={{ background: p.color }} />
          {p.name}
          <span className="ml-auto pl-4 font-medium text-ink tabular-nums">{formatNumber(Number(p.value))}</span>
        </p>
      ))}
    </div>
  );
}

export function ConversationsChart({ data, height = 240 }: { data: { label: string; ai: number; team: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={margin} maxBarSize={24} barCategoryGap="25%">
        {grid}
        <XAxis dataKey="label" tick={tick} axisLine={{ stroke: "var(--line-strong)" }} tickLine={false} minTickGap={24} />
        {yAxis}
        <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--sunken)" }} isAnimationActive={false} />
        <Bar name="AI" dataKey="ai" stackId="c" fill="var(--ai)" stroke="var(--surface)" strokeWidth={1} isAnimationActive={false} />
        <Bar name="Team" dataKey="team" stackId="c" fill="var(--team)" stroke="var(--surface)" strokeWidth={1} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function MessagesChart({ data }: { data: { label: string; messages: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data} margin={margin}>
        {grid}
        <XAxis dataKey="label" tick={tick} axisLine={{ stroke: "var(--line-strong)" }} tickLine={false} minTickGap={24} />
        {yAxis}
        <Tooltip content={<ChartTooltip />} cursor={{ stroke: "var(--line-strong)" }} isAnimationActive={false} />
        <Line name="Messages" dataKey="messages" stroke="var(--muted)" strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: "var(--surface)", strokeWidth: 2 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function HourlyChart({ data }: { data: { hour: number; count: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={margin} maxBarSize={16}>
        {grid}
        <XAxis dataKey="hour" tick={tick} axisLine={{ stroke: "var(--line-strong)" }} tickLine={false} ticks={[0, 6, 12, 18]} tickFormatter={formatHour} />
        {yAxis}
        <Tooltip content={<ChartTooltip formatLabel={(h) => formatHour(Number(h))} />} cursor={{ fill: "var(--sunken)" }} isAnimationActive={false} />
        <Bar name="Conversations" dataKey="count" fill="var(--muted)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
