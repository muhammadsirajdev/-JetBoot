import Link from "next/link";
import { HandlerBadge, StatusDot, tdClass, thClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { isOpen, type ConversationRow } from "@/lib/conversations";
import { formatDateTime, formatDuration, formatRelative, visitorName } from "@/lib/format";

export function ConversationTable({ rows, timeZone, compact }: { rows: ConversationRow[]; timeZone: string; compact?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="border-y border-line">
          <tr>
            <th scope="col" className={thClass}>Conversation</th>
            <th scope="col" className={thClass}>Handled by</th>
            <th scope="col" className={cn(thClass, "hidden text-right md:table-cell")}>Messages</th>
            {!compact && <th scope="col" className={cn(thClass, "hidden lg:table-cell")}>Length</th>}
            <th scope="col" className={cn(thClass, "hidden sm:table-cell")}>Started</th>
            <th scope="col" className={cn(thClass, "hidden sm:table-cell")}>Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((s) => (
            <tr key={s.id} className="relative transition-colors hover:bg-canvas">
              <td className={cn(tdClass, "w-full max-w-0")}>
                {/* The link covers the whole row */}
                <Link href={`/dashboard/chats/${s.id}`} className="block truncate font-medium after:absolute after:inset-0">
                  {s.messages[0]?.content ?? "No messages"}
                </Link>
                <p className="text-xs text-faint">{visitorName(s.endUserIdentifier)}</p>
              </td>
              <td className={tdClass}>
                <span className="flex items-center gap-2 text-control whitespace-nowrap text-muted">
                  <HandlerBadge type={s.sessionType} />
                  <span className="hidden lg:inline">{s.assignedMember?.name}</span>
                </span>
              </td>
              <td className={cn(tdClass, "hidden text-right tabular-nums md:table-cell")}>{s._count.messages}</td>
              {!compact && (
                <td className={cn(tdClass, "hidden text-control whitespace-nowrap text-muted lg:table-cell")}>
                  {s.endedAt ? formatDuration(s.endedAt.getTime() - s.startedAt.getTime()) : "Ongoing"}
                </td>
              )}
              <td className={cn(tdClass, "hidden text-control whitespace-nowrap text-muted sm:table-cell")}>
                <time dateTime={s.startedAt.toISOString()} title={formatDateTime(s.startedAt, timeZone)}>{formatRelative(s.startedAt)}</time>
              </td>
              <td className={cn(tdClass, "hidden sm:table-cell")}>
                {isOpen(s) ? <StatusDot tone="good">Open</StatusDot> : <StatusDot tone="neutral">Closed</StatusDot>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
