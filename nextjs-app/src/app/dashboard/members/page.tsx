import type { Metadata } from "next";
import { InviteForm } from "@/components/dashboard/InviteForm";
import { Badge, Page, PageHeader, Panel } from "@/components/ui";
import { requireOwner } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { getTimeZone } from "@/lib/timezone";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const { orgId, userId } = await requireOwner();
  const [members, invites, timeZone] = await Promise.all([
    db.user.findMany({
      where: { orgId },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
    db.invite.findMany({
      where: { orgId, usedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, email: true, expiresAt: true },
      orderBy: { createdAt: "desc" },
    }),
    getTimeZone(),
  ]);

  return (
    <Page className="max-w-4xl">
      <PageHeader title="Team" description="Support agents answer live chats and see every conversation. Only you, the owner, can change the chatbot." />
      <Panel title="Invite a support agent" description="JetBoot doesn't send the email for you. Create a link and share it yourself.">
        <InviteForm />
      </Panel>
      <Panel title="Members" flush>
        <ul className="divide-y divide-line border-t border-line">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-4 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{m.name}{m.id === userId && <span className="font-normal text-faint"> (you)</span>}</p>
                <p className="truncate text-control text-muted">{m.email}</p>
              </div>
              <p className="hidden text-control text-muted sm:block">Joined {formatDate(m.createdAt, timeZone)}</p>
              <Badge>{m.role === "OWNER" ? "Owner" : "Support agent"}</Badge>
            </li>
          ))}
        </ul>
      </Panel>
      {invites.length > 0 && (
        <Panel title="Waiting to join" flush>
          <ul className="divide-y divide-line border-t border-line">
            {invites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-4 px-5 py-3">
                <p className="truncate font-medium">{i.email}</p>
                <p className="text-control text-muted">Link expires {formatDate(i.expiresAt, timeZone)}</p>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </Page>
  );
}
