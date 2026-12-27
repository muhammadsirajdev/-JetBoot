import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { REJOIN_WINDOW_MS } from "@/lib/chat-config";
import { db } from "@/lib/db";

export type ConversationFilters = {
  q?: string;
  type?: "BOT" | "LIVE";
  status?: "open" | "closed";
  days?: number;
};

export const PAGE_SIZE = 25;

/**
 * Live chats are open until they end. AI chats are open while the visitor
 * can still continue them, because their endedAt follows the latest reply.
 */
export function openWhere(): Prisma.ChatSessionWhereInput {
  const cutoff = new Date(Date.now() - REJOIN_WINDOW_MS);
  return { OR: [{ endedAt: null }, { sessionType: "BOT", endedAt: { gt: cutoff } }] };
}

export function isOpen(s: { sessionType: string; endedAt: Date | null }) {
  return !s.endedAt || (s.sessionType === "BOT" && Date.now() - s.endedAt.getTime() < REJOIN_WINDOW_MS);
}

export async function listConversations(orgId: string, filters: ConversationFilters = {}, page = 1, take = PAGE_SIZE) {
  const { q, type, status, days } = filters;
  const and: Prisma.ChatSessionWhereInput[] = [{ orgId }];

  if (type) and.push({ sessionType: type });
  if (status) and.push(status === "open" ? openWhere() : { NOT: openWhere() });
  if (days) and.push({ startedAt: { gte: new Date(Date.now() - days * 86_400_000) } });
  if (q) {
    // People see "Visitor 4507", so let them search for it.
    const id = q.replace(/^visitor\s+/i, "");
    and.push({
      OR: [
        { endUserIdentifier: { contains: id, mode: "insensitive" } },
        { messages: { some: { content: { contains: q, mode: "insensitive" } } } },
      ],
    });
  }

  const where = { AND: and };
  const [rows, total] = await Promise.all([
    db.chatSession.findMany({
      where,
      orderBy: { startedAt: "desc" },
      skip: (page - 1) * take,
      take,
      include: {
        _count: { select: { messages: true } },
        assignedMember: { select: { name: true } },
        messages: {
          where: { senderType: "END_USER" },
          orderBy: { createdAt: "asc" },
          take: 1,
          select: { content: true },
        },
      },
    }),
    db.chatSession.count({ where }),
  ]);
  return { rows, total };
}

export type ConversationRow = Awaited<ReturnType<typeof listConversations>>["rows"][number];
