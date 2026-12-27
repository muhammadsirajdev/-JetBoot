import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { answerQuestion } from "@/lib/rag/query";
import { getBotHistory, saveBotExchange } from "@/lib/bot-session";

const bodySchema = z.object({
  question: z.string().min(1).max(1000),
  sessionId: z.string().optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  // Rate limit: 20 requests per minute per IP
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const allowed = await rateLimit(`chat:${ip}`, 20, 60);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }

  const { slug } = await params;
  const org = await db.organization.findUnique({ where: { slug } });
  if (!org) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = bodySchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "question must be a non-empty string (max 1000 chars)" }, { status: 400 });
  }

  const { question, sessionId } = body.data;
  const askedAt = new Date();

  let answer: string;
  try {
    answer = await answerQuestion(org.id, question);
  } catch (err) {
    console.error("[chat] failed to answer:", err);
    return NextResponse.json({ error: "AI service unavailable" }, { status: 502 });
  }

  // The visitor should still get the answer if saving the history fails.
  try {
    const savedId = await saveBotExchange(org.id, sessionId, question, answer, askedAt);
    return NextResponse.json({ answer, sessionId: savedId });
  } catch (err) {
    console.error("[chat] failed to save history:", err);
    return NextResponse.json({ answer, sessionId });
  }
}

/** Returns the messages of a recent chat, so the widget can continue it after a reload. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const org = await db.organization.findUnique({ where: { slug } });
  if (!org) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const sessionId = req.nextUrl.searchParams.get("sessionId");
  const messages = sessionId ? await getBotHistory(org.id, sessionId) : null;
  return NextResponse.json({ messages });
}
