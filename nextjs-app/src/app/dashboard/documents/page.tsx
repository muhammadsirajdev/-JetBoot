import type { Metadata } from "next";
import { KnowledgeManager } from "@/components/dashboard/KnowledgeManager";
import { Page } from "@/components/ui";
import { requireOwner } from "@/lib/auth-guard";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Knowledge" };

export default async function KnowledgePage() {
  const { orgId } = await requireOwner();
  const documents = await db.document.findMany({
    where: { orgId },
    orderBy: { uploadedAt: "desc" },
    include: { _count: { select: { chunks: true } } },
  });

  return (
    <Page>
      <KnowledgeManager initial={documents.map((d) => ({ ...d, uploadedAt: d.uploadedAt.toISOString() }))} />
    </Page>
  );
}
