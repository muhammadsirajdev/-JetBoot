import type { Metadata } from "next";
import { AppearanceEditor } from "@/components/dashboard/AppearanceEditor";
import { Page } from "@/components/ui";
import { getFaqs } from "@/lib/analytics";
import { requireOwner } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { resolveTheme } from "@/lib/widget-theme";

export const metadata: Metadata = { title: "Appearance" };

export default async function AppearancePage() {
  const { orgId } = await requireOwner();
  const [org, faqs] = await Promise.all([
    db.organization.findUniqueOrThrow({ where: { id: orgId } }),
    getFaqs(orgId),
  ]);

  return (
    <Page>
      <AppearanceEditor
        initial={resolveTheme(org.widgetTheme)}
        orgName={org.name}
        slug={org.slug}
        questions={faqs.map((f) => f.question)}
      />
    </Page>
  );
}
