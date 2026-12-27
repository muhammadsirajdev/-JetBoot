import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { getProducer } from "@/lib/kafka";
import { uploadToS3, s3KeyForDoc } from "@/lib/s3";

const MAX_SIZE = 5 * 1024 * 1024;

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const documents = await db.document.findMany({
    where: { orgId: session.orgId },
    orderBy: { uploadedAt: "desc" },
    include: { _count: { select: { chunks: true } } },
  });

  return NextResponse.json(documents);
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "OWNER") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });
  if (!file.name.endsWith(".txt")) return NextResponse.json({ error: "Only .txt files are allowed" }, { status: 400 });
  if (file.size > MAX_SIZE) return NextResponse.json({ error: "File exceeds 5 MB limit" }, { status: 400 });

  const doc = await db.document.create({
    data: { orgId: session.orgId, filename: file.name, filePath: "", status: "PENDING" },
  });

  const s3Key = s3KeyForDoc(session.orgId, doc.id);
  await uploadToS3(s3Key, Buffer.from(await file.arrayBuffer()));
  await db.document.update({ where: { id: doc.id }, data: { filePath: s3Key } });

  const producer = await getProducer();
  await producer.send({
    topic: "document.uploaded",
    messages: [{ key: doc.id, value: JSON.stringify({ docId: doc.id, orgId: session.orgId, s3Key }) }],
  });

  return NextResponse.json({ ...doc, filePath: s3Key }, { status: 202 });
}
