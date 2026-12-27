import { db } from "@/lib/db";
import { embed, generateAnswer } from "./openai";
import { similaritySearch, type Source } from "./vector-store";

const TOP_K_CHUNKS = 5;

export async function answerWithSources(
  orgId: string,
  question: string
): Promise<{ answer: string; sources: Source[] }> {
  const [org, [embedding]] = await Promise.all([
    db.organization.findUniqueOrThrow({ where: { id: orgId }, select: { name: true } }),
    embed([question]),
  ]);
  const sources = await similaritySearch(orgId, embedding, TOP_K_CHUNKS);

  if (sources.length === 0) {
    return { answer: "I don't have enough information to answer that question yet.", sources };
  }
  return { answer: await generateAnswer(org.name, sources.map((s) => s.content), question), sources };
}

export async function answerQuestion(orgId: string, question: string): Promise<string> {
  return (await answerWithSources(orgId, question)).answer;
}
