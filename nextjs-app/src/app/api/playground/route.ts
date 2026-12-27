import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { answerWithSources } from "@/lib/rag/query";
import { rateLimit } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";

const bodySchema = z.object({ question: z.string().trim().min(1).max(1000) });

/** Answers like the public widget, but saves nothing, so tests don't affect history or analytics. */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "OWNER") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  if (!(await rateLimit(`playground:${session.userId}`, 20, 60))) {
    return NextResponse.json({ error: "That's a lot of questions. Wait a minute and try again." }, { status: 429 });
  }

  const body = bodySchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Write a question of up to 1,000 characters." }, { status: 400 });
  }

  const startedAt = Date.now();
  try {
    const { answer, sources } = await answerWithSources(session.orgId, body.data.question);
    return NextResponse.json({ answer, sources, ms: Date.now() - startedAt });
  } catch (err) {
    console.error("[playground] failed to answer:", err);
    return NextResponse.json({ error: "The AI service didn't respond. Check your OpenAI key and try again." }, { status: 502 });
  }
}
