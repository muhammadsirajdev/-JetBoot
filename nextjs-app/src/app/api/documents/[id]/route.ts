import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { deleteFromS3 } from "@/lib/s3";
import { redis } from "@/lib/redis";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "OWNER") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const doc = await db.document.findUnique({ where: { id } });

  if (!doc || doc.orgId !== session.orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Delete DB row (cascades to document_chunks)
  await db.document.delete({ where: { id } });

  // Delete from S3
  if (doc.filePath) {
    await deleteFromS3(doc.filePath).catch(() => null);
  }

  // Invalidate Redis questions cache so stale FAQs don't linger
  await redis.del(`questions:${session.orgId}`).catch(() => null);

  return NextResponse.json({ success: true });
}
