import { Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ConversationsChart } from "@/components/charts";
import { AnsweredBar, Change, Figures, Legend } from "@/components/charts/figures";
import { ConversationTable } from "@/components/conversations/conversation-table";
import { ButtonLink, EmptyState, linkClass, Page, PageHeader, Panel, StatusDot } from "@/components/ui";
import { getDaily, getPeriod } from "@/lib/analytics";
import { requireSession } from "@/lib/auth-guard";
import { cn } from "@/lib/cn";
import { listConversations, openWhere } from "@/lib/conversations";
import { db } from "@/lib/db";
import { formatNumber, plural } from "@/lib/format";
import { getTimeZone } from "@/lib/timezone";
import { isThemeSaved } from "@/lib/widget-theme";

export const metadata: Metadata = { title: "Overview" };

const DAYS = 7;

export default async function OverviewPage() {
  const { orgId, role } = await requireSession();
  const isOwner = role === "OWNER";
  const timeZone = await getTimeZone();

  const [org, { current, previous }, daily, documents, openCount, recent] = await Promise.all([
    db.organization.findUniqueOrThrow({ where: { id: orgId } }),
    getPeriod(orgId, DAYS, timeZone),
    getDaily(orgId, 14, timeZone),
    db.document.groupBy({ by: ["status"], where: { orgId }, _count: true }),
    db.chatSession.count({ where: { AND: [{ orgId }, openWhere()] } }),
    listConversations(orgId, {}, 1, 6),
  ]);

  const docs = (status: string) => documents.find((d) => d.status === status)?._count ?? 0;
  const ready = docs("READY");
  const processing = docs("PENDING") + docs("PROCESSING");
  const failed = docs("FAILED");

  const steps = [
    { done: ready > 0, title: "Add your knowledge", text: "Upload a document so the chatbot has something to answer from.", href: "/dashboard/documents", action: "Add documents" },
    { done: isThemeSaved(org.widgetTheme), title: "Make it yours", text: "Set the chatbot's name, colour and welcome message.", href: "/dashboard/widget", action: "Edit appearance" },
    { done: recent.total > 0, title: "Have your first conversation", text: "Add one line of code to your website and ask the chatbot something.", href: "/dashboard/install", action: "Install" },
  ];
  const nextStep = steps.findIndex((s) => !s.done);

  return (
    <Page>
      <PageHeader
        title="Overview"
        description={
          ready > 0
            ? `Your chatbot is answering from ${plural(ready, "document")}.`
            : "Your chatbot has no knowledge yet, so it can't answer questions."
        }
        actions={
          <>
            {isOwner && <ButtonLink href="/dashboard/playground">Test chatbot</ButtonLink>}
            <ButtonLink href="/dashboard/support" variant="primary">Open inbox</ButtonLink>
          </>
        }
      />

      {isOwner && nextStep !== -1 && (
        <Panel title="Finish setting up" description={`${steps.filter((s) => s.done).length} of ${steps.length} steps done`} flush>
          <ol className="divide-y divide-line border-t border-line">
            {steps.map((step, i) => (
              <li key={step.title} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-3.5">
                <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold", step.done ? "bg-good-soft text-good-ink" : "border border-line-strong text-muted")}>
                  {step.done ? <Check size={14} aria-label="Done" /> : i + 1}
                </span>
                <div className="min-w-48 flex-1">
                  <p className={cn("font-medium", step.done && "text-muted")}>{step.title}</p>
                  {!step.done && <p className="text-control text-muted">{step.text}</p>}
                </div>
                {!step.done && <ButtonLink href={step.href} size="sm" variant={i === nextStep ? "primary" : "secondary"}>{step.action}</ButtonLink>}
              </li>
            ))}
          </ol>
        </Panel>
      )}

      {/* A new workspace has nothing to measure yet */}
      {recent.total > 0 && (
        <>
          <Panel title="Who answered your customers" description={`Last ${DAYS} days`}>
            <AnsweredBar ai={current.ai} team={current.team} />
          </Panel>

          <Figures
            items={[
              { label: "Conversations", value: formatNumber(current.total), note: <Change current={current.total} previous={previous.total} days={DAYS} /> },
              { label: "Messages", value: formatNumber(current.messages), note: <Change current={current.messages} previous={previous.messages} days={DAYS} /> },
              { label: "Messages per conversation", value: current.total ? (current.messages / current.total).toFixed(1) : "0", note: `Average, last ${DAYS} days` },
              { label: "Open now", value: formatNumber(openCount), note: "Visitors who can still reply" },
            ]}
          />
        </>
      )}

      <div className={cn("grid gap-7", recent.total > 0 && "lg:grid-cols-3")}>
        {recent.total > 0 && (
          <Panel title="Conversations per day" description="Last 14 days" actions={<Legend />} className="lg:col-span-2">
            <ConversationsChart data={daily} />
          </Panel>
        )}
        <Panel title="Knowledge" description="What the chatbot answers from">
          <ul className="space-y-2.5">
            <li className="flex justify-between"><StatusDot tone="good">Ready</StatusDot><span className="font-medium tabular-nums">{ready}</span></li>
            <li className="flex justify-between"><StatusDot tone="warn">Processing</StatusDot><span className="font-medium tabular-nums">{processing}</span></li>
            <li className="flex justify-between"><StatusDot tone="bad">Failed</StatusDot><span className="font-medium tabular-nums">{failed}</span></li>
          </ul>
          <p className="mt-4 border-t border-line pt-4 text-control text-muted">
            {failed > 0
              ? `${plural(failed, "document")} couldn't be processed, so the chatbot doesn't know what's inside.`
              : ready > 0
                ? "Everything you've added is in use. Add more whenever customers ask something new."
                : "Add a document to get started."}
          </p>
          {isOwner && <Link href="/dashboard/documents" className={cn(linkClass, "mt-3 inline-block text-control")}>Manage knowledge</Link>}
        </Panel>
      </div>

      <Panel
        title="Recent conversations"
        flush
        actions={recent.total > 0 && <Link href="/dashboard/chats" className={cn(linkClass, "text-control")}>View all</Link>}
      >
        {recent.rows.length > 0 ? (
          <ConversationTable rows={recent.rows} timeZone={timeZone} compact />
        ) : (
          <EmptyState title="No conversations yet" action={isOwner && <ButtonLink href="/dashboard/install">Install on your website</ButtonLink>}>
            They&rsquo;ll appear here as soon as a visitor writes to your chatbot.
          </EmptyState>
        )}
      </Panel>
    </Page>
  );
}
