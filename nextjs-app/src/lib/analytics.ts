import "server-only";
import { db } from "@/lib/db";
import { redis } from "@/lib/redis";

export type DayPoint = { day: string; label: string; ai: number; team: number; messages: number };
export type Faq = { question: string; answer: string };

/** Start of the day `days - 1` days ago in the viewer's time zone. */
async function startOfRange(days: number, timeZone: string): Promise<Date> {
  const [row] = await db.$queryRaw<{ start: Date }[]>`
    SELECT (date_trunc('day', now() AT TIME ZONE ${timeZone}) - make_interval(days => ${days - 1}::int))
           AT TIME ZONE ${timeZone} AS start
  `;
  return row.start;
}

export async function getSummary(orgId: string, from: Date, to?: Date) {
  const startedAt = { gte: from, lt: to };
  const [ai, team, messages] = await Promise.all([
    db.chatSession.count({ where: { orgId, sessionType: "BOT", startedAt } }),
    db.chatSession.count({ where: { orgId, sessionType: "LIVE", startedAt } }),
    db.message.count({ where: { session: { orgId }, createdAt: startedAt } }),
  ]);
  return { ai, team, total: ai + team, messages };
}

/** Totals for a period and for the equally long period before it. */
export async function getPeriod(orgId: string, days: number, timeZone: string) {
  const [from, previousFrom] = await Promise.all([
    startOfRange(days, timeZone),
    startOfRange(days * 2, timeZone),
  ]);
  const [current, previous] = await Promise.all([
    getSummary(orgId, from),
    getSummary(orgId, previousFrom, from),
  ]);
  return { from, current, previous };
}

// Timestamps are stored in UTC without a zone, so they are converted before grouping.
export async function getDaily(orgId: string, days: number, timeZone: string): Promise<DayPoint[]> {
  const from = await startOfRange(days, timeZone);
  const [sessions, messages] = await Promise.all([
    db.$queryRaw<{ day: string; type: string; count: number }[]>`
      SELECT to_char("startedAt" AT TIME ZONE 'UTC' AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS day,
             "sessionType"::text AS type, COUNT(*)::int AS count
      FROM chat_sessions
      WHERE "orgId" = ${orgId} AND "startedAt" >= ${from}
      GROUP BY 1, 2
    `,
    db.$queryRaw<{ day: string; count: number }[]>`
      SELECT to_char(m."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS day,
             COUNT(*)::int AS count
      FROM messages m JOIN chat_sessions s ON s.id = m."sessionId"
      WHERE s."orgId" = ${orgId} AND m."createdAt" >= ${from}
      GROUP BY 1
    `,
  ]);

  const today = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - (days - 1 - i));
    const day = date.toISOString().slice(0, 10);
    const count = (type: string) => sessions.find((s) => s.day === day && s.type === type)?.count ?? 0;
    return {
      day,
      label: date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
      ai: count("BOT"),
      team: count("LIVE"),
      messages: messages.find((m) => m.day === day)?.count ?? 0,
    };
  });
}

export async function getHourly(orgId: string, from: Date, timeZone: string) {
  const rows = await db.$queryRaw<{ hour: number; count: number }[]>`
    SELECT EXTRACT(HOUR FROM "startedAt" AT TIME ZONE 'UTC' AT TIME ZONE ${timeZone})::int AS hour,
           COUNT(*)::int AS count
    FROM chat_sessions
    WHERE "orgId" = ${orgId} AND "startedAt" >= ${from}
    GROUP BY 1
  `;
  return Array.from({ length: 24 }, (_, hour) => ({
    hour,
    count: rows.find((r) => r.hour === hour)?.count ?? 0,
  }));
}

export async function getMessagesBySender(orgId: string, from: Date) {
  const rows = await db.message.groupBy({
    by: ["senderType"],
    where: { session: { orgId }, createdAt: { gte: from } },
    _count: true,
  });
  const count = (type: string) => rows.find((r) => r.senderType === type)?._count ?? 0;
  return { visitors: count("END_USER"), ai: count("BOT"), team: count("MEMBER") };
}

/** Average length of live chats that have ended. AI chats have no real end, so they are left out. */
export async function getAverageLiveChatMs(orgId: string, from: Date): Promise<number | null> {
  const [row] = await db.$queryRaw<{ ms: number | null }[]>`
    SELECT (AVG(EXTRACT(EPOCH FROM ("endedAt" - "startedAt"))) * 1000)::float8 AS ms
    FROM chat_sessions
    WHERE "orgId" = ${orgId} AND "sessionType" = 'LIVE' AND "endedAt" IS NOT NULL AND "startedAt" >= ${from}
  `;
  return row.ms;
}

export async function getFaqs(orgId: string): Promise<Faq[]> {
  const saved = await redis.get(`questions:${orgId}`);
  return saved ? JSON.parse(saved) : [];
}

export async function getQuestionClicks(orgId: string) {
  const clicks = await redis.hgetall(`q_clicks:${orgId}`);
  return Object.entries(clicks)
    .map(([question, n]) => ({ question, clicks: Number(n) }))
    .sort((a, b) => b.clicks - a.clicks);
}
