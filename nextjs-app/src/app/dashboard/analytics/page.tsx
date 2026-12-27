import type { Metadata } from "next";
import { ConversationsChart, HourlyChart, MessagesChart } from "@/components/charts";
import { AnsweredBar, BarList, Change, Figures, Legend } from "@/components/charts/figures";
import { EmptyState, Page, PageHeader, Panel, SegmentedLinks, tdClass, thClass } from "@/components/ui";
import { getAverageLiveChatMs, getDaily, getHourly, getMessagesBySender, getPeriod, getQuestionClicks } from "@/lib/analytics";
import { requireSession } from "@/lib/auth-guard";
import { cn } from "@/lib/cn";
import { formatDuration, formatHour, formatNumber } from "@/lib/format";
import { getTimeZone } from "@/lib/timezone";

export const metadata: Metadata = { title: "Analytics" };

const RANGES = [7, 30, 90];

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { orgId } = await requireSession();
  const timeZone = await getTimeZone();
  const requested = Number((await searchParams).days);
  const days = RANGES.includes(requested) ? requested : 30;

  const { from, current, previous } = await getPeriod(orgId, days, timeZone);
  const [daily, hourly, senders, liveMs, clicks] = await Promise.all([
    getDaily(orgId, days, timeZone),
    getHourly(orgId, from, timeZone),
    getMessagesBySender(orgId, from),
    getAverageLiveChatMs(orgId, from),
    getQuestionClicks(orgId),
  ]);
  const busiest = hourly.reduce((a, b) => (b.count > a.count ? b : a));

  const header = (
    <PageHeader
      title="Analytics"
      description="How much customers use your chatbot, and who ends up answering them."
      actions={
        <SegmentedLinks
          label="Date range"
          items={RANGES.map((d) => ({ href: `/dashboard/analytics?days=${d}`, label: `${d} days`, active: d === days }))}
        />
      }
    />
  );

  if (current.total === 0 && current.messages === 0) {
    return (
      <Page>
        {header}
        <Panel><EmptyState title={`No conversations in the last ${days} days`}>Charts appear here once visitors use the chat.</EmptyState></Panel>
      </Page>
    );
  }

  return (
    <Page>
      {header}

      <Figures
        items={[
          { label: "Conversations", value: formatNumber(current.total), note: <Change current={current.total} previous={previous.total} days={days} /> },
          { label: "Messages", value: formatNumber(current.messages), note: <Change current={current.messages} previous={previous.messages} days={days} /> },
          { label: "Messages per conversation", value: current.total ? (current.messages / current.total).toFixed(1) : "0", note: "Average" },
          { label: "Live chat length", value: liveMs === null ? "None yet" : formatDuration(liveMs), note: "Average of finished live chats" },
        ]}
      />

      <div className="grid gap-7 lg:grid-cols-3">
        <Panel title="Conversations per day" actions={<Legend />} className="lg:col-span-2">
          <ConversationsChart data={daily} height={260} />
          <details className="mt-4 text-control">
            <summary className="w-fit text-muted hover:text-ink">Show as table</summary>
            <div className="mt-3 max-h-72 overflow-auto rounded-md border border-line">
              <table className="w-full">
                <thead className="sticky top-0 bg-surface shadow-[0_1px_0_var(--line)]">
                  <tr>
                    <th scope="col" className={thClass}>Day</th>
                    {["AI", "Team", "Messages"].map((h) => <th key={h} scope="col" className={cn(thClass, "text-right")}>{h}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {daily.toReversed().map((d) => (
                    <tr key={d.day}>
                      <td className={cn(tdClass, "py-1.5")}>{d.label}</td>
                      {[d.ai, d.team, d.messages].map((n, i) => <td key={i} className={cn(tdClass, "py-1.5 text-right tabular-nums")}>{n}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </Panel>
        <Panel title="Who answered">
          <AnsweredBar ai={current.ai} team={current.team} />
          <h3 className="mt-7 mb-3 border-t border-line pt-5 text-control font-semibold">Messages sent by</h3>
          <BarList
            items={[
              { label: "Visitors", value: senders.visitors },
              { label: "AI", value: senders.ai, color: "bg-ai" },
              { label: "Team", value: senders.team, color: "bg-team" },
            ]}
          />
        </Panel>
      </div>

      <div className="grid gap-7 lg:grid-cols-2">
        <Panel title="Messages per day">
          <MessagesChart data={daily} />
        </Panel>
        <Panel title="Busiest hours" description={busiest.count > 0 ? `Most conversations start around ${formatHour(busiest.hour)}, your time` : "In your time zone"}>
          <HourlyChart data={hourly} />
        </Panel>
      </div>

      <Panel title="Suggested questions people click" description="All time. JetBoot writes these from your documents and shows them in the chat." flush={clicks.length === 0}>
        {clicks.length > 0 ? (
          <BarList items={clicks.slice(0, 8).map((c) => ({ label: c.question, value: c.clicks }))} />
        ) : (
          <EmptyState title="No clicks yet">When visitors pick a suggested question instead of typing, it&rsquo;s counted here.</EmptyState>
        )}
      </Panel>
    </Page>
  );
}
