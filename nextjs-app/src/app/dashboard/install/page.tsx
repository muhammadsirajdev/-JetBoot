import type { Metadata } from "next";
import { ButtonLink, buttonClass, Callout, Page, PageHeader, Panel, StatusDot } from "@/components/ui";
import { CopyButton } from "@/components/ui/copy-button";
import { requireOwner } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { formatRelative } from "@/lib/format";

export const metadata: Metadata = { title: "Install" };

const guides = [
  { name: "WordPress", steps: ["Install a plugin that adds code to the footer, such as WPCode.", "Open its footer section and paste the code.", "Save, then clear your site's cache if you use one."] },
  { name: "Shopify", steps: ["Go to Online Store, then Themes, and choose Edit code.", "Open theme.liquid and find </body> near the end.", "Paste the code on the line above it and save."] },
  { name: "Any other website", steps: ["Open the HTML file or template that every page shares.", "Find </body> near the end.", "Paste the code on the line above it and publish."] },
];

export default async function InstallPage() {
  const { orgId } = await requireOwner();
  const [org, ready, latest] = await Promise.all([
    db.organization.findUniqueOrThrow({ where: { id: orgId } }),
    db.document.count({ where: { orgId, status: "READY" } }),
    db.chatSession.findFirst({ where: { orgId }, orderBy: { startedAt: "desc" }, select: { startedAt: true } }),
  ]);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const snippet = `<script src="${appUrl}/widget.js" data-org="${org.slug}"></script>`;
  const isLocal = /\/\/(localhost|127\.)/.test(appUrl);

  return (
    <Page className="max-w-4xl">
      <PageHeader title="Install" description="One line of code adds the chat button to every page of your website." />

      {ready === 0 && (
        <Callout tone="warn" title="Add knowledge before you install">
          The chatbot has no documents to answer from, so visitors won&rsquo;t get useful replies yet.
        </Callout>
      )}

      <ol className="space-y-7">
        <li>
          <Panel title="1. Copy your code">
            <div className="flex items-start gap-3 rounded-md bg-sunken p-3">
              <code className="min-w-0 flex-1 py-1 font-mono text-control break-all">{snippet}</code>
              <CopyButton text={snippet} label="Copy code" />
            </div>
            {isLocal && (
              <div className="mt-3">
                <Callout tone="warn" title="This code only works on this computer">
                  It points to {appUrl}. Once JetBoot is hosted online, set NEXT_PUBLIC_APP_URL to its public address and copy the code again.
                </Callout>
              </div>
            )}
          </Panel>
        </li>
        <li>
          <Panel title="2. Add it to your website" description="Pick what your website runs on. If someone else manages it, send them the code and these steps." flush>
            <div className="divide-y divide-line border-t border-line">
              {guides.map((g) => (
                <details key={g.name} name="platform" className="px-5 py-3">
                  <summary className="font-medium">{g.name}</summary>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
                    {g.steps.map((s) => <li key={s}>{s}</li>)}
                  </ol>
                </details>
              ))}
            </div>
          </Panel>
        </li>
        <li>
          <Panel title="3. Check that it works">
            <p className="max-w-[65ch] text-muted">
              Open your website and look for the round chat button in the bottom right corner. Ask it something, then find the conversation here.
            </p>
            <p className="mt-4">
              {latest ? (
                <StatusDot tone="good">Last conversation started {formatRelative(latest.startedAt)}</StatusDot>
              ) : (
                <StatusDot tone="neutral">No conversations received yet</StatusDot>
              )}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <ButtonLink href="/dashboard/chats">View conversations</ButtonLink>
              <a href={`/widget/${org.slug}`} target="_blank" rel="noreferrer" className={buttonClass({ variant: "ghost" })}>Open the chat on its own</a>
            </div>
          </Panel>
        </li>
      </ol>
    </Page>
  );
}
