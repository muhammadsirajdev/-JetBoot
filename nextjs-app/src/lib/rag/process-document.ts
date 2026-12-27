import { readFile } from "fs/promises";
import { db } from "@/lib/db";
import { redis } from "@/lib/redis";
import { downloadFromS3 } from "@/lib/s3";
import { chunkText } from "./chunk";
import { embed, generateFaqs } from "./openai";
import { storeChunks } from "./vector-store";

const FAQ_COUNT = 7;
const FAQ_SAMPLE_CHUNKS = 10;
const FAQ_TTL_SECONDS = 60 * 60 * 24;

export type DocumentUploadedEvent = {
  docId: string;
  orgId: string;
  s3Key?: string;
  filePath?: string; // local file, sent by prisma/seed.ts
};

type Status = "PROCESSING" | "READY" | "FAILED";

/** Returns false if the document no longer exists. */
async function setStatus(docId: string, status: Status): Promise<boolean> {
  const { count } = await db.document.updateMany({ where: { id: docId }, data: { status } });
  return count > 0;
}

async function cacheFaqs(orgId: string): Promise<void> {
  const chunks = await db.documentChunk.findMany({
    where: { orgId },
    select: { content: true },
    take: FAQ_SAMPLE_CHUNKS,
  });
  const faqs = await generateFaqs(chunks.map((c) => c.content), FAQ_COUNT);
  if (faqs.length > 0) {
    await redis.setex(`questions:${orgId}`, FAQ_TTL_SECONDS, JSON.stringify(faqs));
  }
}

export async function processDocument(event: DocumentUploadedEvent): Promise<void> {
  const { docId, orgId, s3Key, filePath } = event;

  if (!(await setStatus(docId, "PROCESSING"))) {
    console.log(`[worker] doc ${docId} was deleted, skipping`);
    return;
  }

  try {
    let text: string;
    if (s3Key) text = await downloadFromS3(s3Key);
    else if (filePath) text = await readFile(filePath, "utf8");
    else throw new Error("Event has no file location");

    const chunks = chunkText(text);
    if (chunks.length === 0) throw new Error("Document is empty");

    await storeChunks(docId, orgId, chunks, await embed(chunks));
    await setStatus(docId, "READY");
    console.log(`[worker] doc ${docId} ready: ${chunks.length} chunks`);
  } catch (err) {
    console.error(`[worker] doc ${docId} failed:`, err);
    await setStatus(docId, "FAILED");
    return;
  }

  // The document is usable without FAQs, so a failure here doesn't fail it.
  try {
    await cacheFaqs(orgId);
  } catch (err) {
    console.error(`[worker] FAQ generation failed for org ${orgId}:`, err);
  }
}
