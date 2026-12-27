import type { Metadata } from "next";
import { Playground } from "@/components/dashboard/Playground";
import { ButtonLink, Callout, Page, PageHeader } from "@/components/ui";
import { getFaqs } from "@/lib/analytics";
import { requireOwner } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { resolveTheme } from "@/lib/widget-theme";

export const metadata: Metadata = { title: "Playground" };

export default async function PlaygroundPage() {
  const { orgId } = await requireOwner();
  const [org, ready, faqs] = await Promise.all([
    db.organization.findUniqueOrThrow({ where: { id: orgId } }),
    db.document.count({ where: { orgId, status: "READY" } }),
    getFaqs(orgId),
  ]);

  return (
    <Page>
      <PageHeader
        title="Playground"
        description="Ask what your customers would ask, and see which documents each answer came from. Tests aren't saved or counted in analytics."
        actions={<ButtonLink href="/dashboard/documents">Edit knowledge</ButtonLink>}
      />
      {ready === 0 && (
        <Callout tone="warn" title="There's nothing to answer from yet">
          Until a document is ready, the chatbot replies that it doesn&rsquo;t have enough information.
        </Callout>
      )}
      <Playground theme={resolveTheme(org.widgetTheme)} orgName={org.name} questions={faqs.map((f) => f.question)} />
    </Page>
  );
}
