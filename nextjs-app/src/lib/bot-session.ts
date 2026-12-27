import { REJOIN_WINDOW_MS } from "@/lib/chat-config";
import { db } from "@/lib/db";

/**
 * Finds a bot chat the visitor may still continue. The id comes from the browser,
 * so it must be a recent bot session of this organization.
 */
function findOpenBotSession(orgId: string, sessionId: string) {
  return db.chatSession.findFirst({
    where: {
      id: sessionId,
      orgId,
      sessionType: "BOT",
      endedAt: { gt: new Date(Date.now() - REJOIN_WINDOW_MS) },
    },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
}

/** Returns the messages of a chat to continue, or null if it has closed. */
export async function getBotHistory(orgId: string, sessionId: string) {
  const session = await findOpenBotSession(orgId, sessionId);
  if (!session) return null;
  return session.messages.map((m) => ({
    id: m.id,
    role: m.senderType === "END_USER" ? ("user" as const) : ("bot" as const),
    content: m.content,
  }));
}

/**
 * Saves one question and answer, continuing the visitor's session if it is valid.
 * Returns the session id for the widget to send with its next question.
 */
export async function saveBotExchange(
  orgId: string,
  sessionId: string | undefined,
  question: string,
  answer: string,
  askedAt: Date
): Promise<string> {
  const now = new Date();
  const messages = {
    create: [
      { senderType: "END_USER" as const, content: question, createdAt: askedAt },
      { senderType: "BOT" as const, content: answer, createdAt: now },
    ],
  };

  const existing = sessionId ? await findOpenBotSession(orgId, sessionId) : null;

  // Bot chats have no explicit end, so endedAt tracks the latest reply.
  if (existing) {
    await db.chatSession.update({ where: { id: existing.id }, data: { endedAt: now, messages } });
    return existing.id;
  }

  const created = await db.chatSession.create({
    data: {
      orgId,
      sessionType: "BOT",
      endUserIdentifier: `visitor-${askedAt.getTime()}`,
      startedAt: askedAt,
      endedAt: now,
      messages,
    },
  });
  return created.id;
}
