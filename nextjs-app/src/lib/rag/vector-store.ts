import { randomUUID } from "crypto";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

const INSERT_BATCH_SIZE = 100;

// pgvector accepts vectors as text, e.g. "[0.1,0.2]"
const toVector = (embedding: number[]) => JSON.stringify(embedding);

/** Replaces all chunks of a document, so reprocessing never creates duplicates. */
export async function storeChunks(
  docId: string,
  orgId: string,
  chunks: string[],
  embeddings: number[][]
): Promise<void> {
  const rows = chunks.map(
    (content, i) =>
      Prisma.sql`(${randomUUID()}, ${docId}, ${orgId}, ${content}, ${toVector(embeddings[i])}::vector, ${i})`
  );

  await db.$transaction(
    async (tx) => {
      await tx.$executeRaw`DELETE FROM document_chunks WHERE doc_id = ${docId}`;
      for (let i = 0; i < rows.length; i += INSERT_BATCH_SIZE) {
        await tx.$executeRaw`
          INSERT INTO document_chunks (id, doc_id, org_id, content, embedding, chunk_index)
          VALUES ${Prisma.join(rows.slice(i, i + INSERT_BATCH_SIZE))}
        `;
      }
    },
    { timeout: 60_000 }
  );
}

export type Source = { filename: string; content: string };

export async function similaritySearch(
  orgId: string,
  embedding: number[],
  limit: number
): Promise<Source[]> {
  return db.$queryRaw<Source[]>`
    SELECT d.filename, c.content
    FROM document_chunks c JOIN documents d ON d.id = c.doc_id
    WHERE c.org_id = ${orgId}
    ORDER BY c.embedding <=> ${toVector(embedding)}::vector
    LIMIT ${limit}
  `;
}
