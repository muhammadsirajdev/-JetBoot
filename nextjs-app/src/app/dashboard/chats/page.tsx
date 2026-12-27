import type { Metadata } from "next";
import { ConversationTable } from "@/components/conversations/conversation-table";
import { ConversationFilters } from "@/components/conversations/filters";
import { ButtonLink, EmptyState, Page, PageHeader, Panel } from "@/components/ui";
import { requireSession } from "@/lib/auth-guard";
import { listConversations, PAGE_SIZE } from "@/lib/conversations";
import { plural } from "@/lib/format";
import { getTimeZone } from "@/lib/timezone";

export const metadata: Metadata = { title: "Conversations" };

type Params = { q?: string; type?: string; status?: string; days?: string; page?: string };

export default async function ConversationsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const { orgId } = await requireSession();
  const params = await searchParams;
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);

  const [{ rows, total }, timeZone] = await Promise.all([
    listConversations(
      orgId,
      {
        q: params.q,
        type: params.type === "BOT" || params.type === "LIVE" ? params.type : undefined,
        status: params.status === "open" || params.status === "closed" ? params.status : undefined,
        days: [1, 7, 30, 90].includes(Number(params.days)) ? Number(params.days) : undefined,
      },
      page
    ),
    getTimeZone(),
  ]);

  const filtered = Boolean(params.q || params.type || params.status || params.days);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (n: number) => {
    const entries = Object.entries({ ...params, page: String(n) }).filter((e): e is [string, string] => Boolean(e[1]));
    return `/dashboard/chats?${new URLSearchParams(entries)}`;
  };

  return (
    <Page>
      <PageHeader title="Conversations" description="Every chat your AI and your team have had with visitors." />
      <ConversationFilters />
      <Panel flush>
        {rows.length > 0 ? (
          <>
            <p className="px-5 py-3 text-control text-muted">{plural(total, "conversation")}</p>
            <ConversationTable rows={rows} timeZone={timeZone} />
          </>
        ) : filtered ? (
          <EmptyState title="Nothing matches these filters" action={<ButtonLink href="/dashboard/chats">Clear filters</ButtonLink>}>
            Try a different word, or a longer time range.
          </EmptyState>
        ) : (
          <EmptyState title="No conversations yet">Once a visitor writes to your chatbot, the full transcript is kept here.</EmptyState>
        )}
      </Panel>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between">
          <p className="text-control text-muted">Page {page} of {pages}</p>
          <div className="flex gap-2">
            {page > 1 && <ButtonLink size="sm" href={pageHref(page - 1)}>Previous</ButtonLink>}
            {page < pages && <ButtonLink size="sm" href={pageHref(page + 1)}>Next</ButtonLink>}
          </div>
        </nav>
      )}
    </Page>
  );
}
