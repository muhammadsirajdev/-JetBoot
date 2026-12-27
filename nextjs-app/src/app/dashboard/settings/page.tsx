import type { Metadata } from "next";
import type { ReactNode } from "react";
import { logout } from "@/app/actions/auth";
import { Button, Page, PageHeader, Panel } from "@/components/ui";
import { requireSession } from "@/lib/auth-guard";
import { REJOIN_WINDOW_MS } from "@/lib/chat-config";
import { db } from "@/lib/db";
import { formatDate, plural } from "@/lib/format";
import { getTimeZone } from "@/lib/timezone";

export const metadata: Metadata = { title: "Settings" };

function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-line border-t border-line">
      {items.map(([label, value]) => (
        <div key={label} className="grid gap-x-4 px-5 py-3 sm:grid-cols-[12rem_1fr]">
          <dt className="text-muted">{label}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function SettingsPage() {
  const { orgId, userId } = await requireSession();
  const [org, user, timeZone] = await Promise.all([
    db.organization.findUniqueOrThrow({ where: { id: orgId } }),
    db.user.findUniqueOrThrow({ where: { id: userId } }),
    getTimeZone(),
  ]);

  return (
    <Page className="max-w-4xl">
      <PageHeader title="Settings" description="Details of your account and this workspace. They're set when you sign up and can't be edited here yet." />
      <Panel title="Your account" flush>
        <Details items={[["Name", user.name], ["Email", user.email], ["Role", user.role === "OWNER" ? "Owner" : "Support agent"], ["Time zone", `${timeZone}, from your browser`]]} />
        <form action={logout} className="border-t border-line px-5 py-4"><Button type="submit">Sign out</Button></form>
      </Panel>
      <Panel title="Workspace" flush>
        <Details items={[["Name", org.name], ["Workspace address", org.slug], ["Created", formatDate(org.createdAt, timeZone)]]} />
      </Panel>
      <Panel title="How chats work" flush>
        <Details
          items={[
            ["Returning visitors", `Can continue the same chat for ${plural(REJOIN_WINDOW_MS / 60_000, "minute")} after leaving`],
            ["Live chat", "Each agent talks to one visitor at a time. Others wait in line."],
            ["Fair use", "Each visitor can ask the AI up to 20 questions a minute"],
          ]}
        />
      </Panel>
    </Page>
  );
}
