import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Message } from "@/components/conversations/message";
import { EmptyState, HandlerBadge, Page, PageHeader, Panel, StatusDot } from "@/components/ui";
import { requireSession } from "@/lib/auth-guard";
import { isOpen } from "@/lib/conversations";
import { db } from "@/lib/db";
import { formatDateTime, formatDuration, formatTime, visitorName } from "@/lib/format";
import { getTimeZone } from "@/lib/timezone";
import { resolveTheme } from "@/lib/widget-theme";

export const metadata: Metadata = { title: "Conversation" };

export default async function TranscriptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { orgId } = await requireSession();
  const [chat, timeZone] = await Promise.all([
    db.chatSession.findFirst({
      where: { id, orgId },
      include: {
        messages: { orderBy: { createdAt: "asc" }, include: { sender: { select: { name: true } } } },
        assignedMember: { select: { name: true } },
        org: { select: { widgetTheme: true } },
      },
    }),
    getTimeZone(),
  ]);
  if (!chat) notFound();

  const visitor = visitorName(chat.endUserIdentifier);
  const { botName } = resolveTheme(chat.org.widgetTheme);

  const details = [
    ["Handled by", <span key="h" className="flex items-center gap-2"><HandlerBadge type={chat.sessionType} />{chat.sessionType === "BOT" ? botName : chat.assignedMember?.name}</span>],
    ["Status", isOpen(chat) ? <StatusDot key="s" tone="good">Open</StatusDot> : <StatusDot key="s" tone="neutral">Closed</StatusDot>],
    ["Started", formatDateTime(chat.startedAt, timeZone)],
    [chat.sessionType === "BOT" ? "Last reply" : "Ended", chat.endedAt ? formatDateTime(chat.endedAt, timeZone) : "Ongoing"],
    ["Length", chat.endedAt ? formatDuration(chat.endedAt.getTime() - chat.startedAt.getTime()) : "Ongoing"],
    ["Messages", chat.messages.length],
    ["Visitor ID", <span key="v" className="break-all">{chat.endUserIdentifier}</span>],
  ] as const;

  return (
    <Page className="space-y-5">
      <Link href="/dashboard/chats" className="inline-flex items-center gap-1.5 text-control text-muted hover:text-ink">
        <ArrowLeft size={14} aria-hidden /> Conversations
      </Link>
      <PageHeader title={visitor} />
      <div className="grid items-start gap-7 lg:grid-cols-[1fr_18rem]">
        <Panel>
          {chat.messages.length > 0 ? (
            <div className="space-y-4">
              {chat.messages.map((m) => (
                <Message
                  key={m.id}
                  sender={m.senderType}
                  name={m.senderType === "END_USER" ? visitor : m.senderType === "BOT" ? botName : (m.sender?.name ?? "Team")}
                  time={formatTime(m.createdAt, timeZone)}
                >
                  {m.content}
                </Message>
              ))}
            </div>
          ) : (
            <EmptyState title="No messages">The visitor connected but left before anyone wrote.</EmptyState>
          )}
        </Panel>
        <Panel title="Details" className="order-first lg:order-none">
          <dl className="space-y-3 text-control">
            {details.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[5.5rem_1fr] gap-3">
                <dt className="text-faint">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    </Page>
  );
}
