import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { redis } from "@/lib/redis";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const org = await db.organization.findUnique({ where: { slug } });
  if (!org) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const cached = await redis.get(`questions:${org.id}`);
  if (!cached) return NextResponse.json([]);

  return NextResponse.json(JSON.parse(cached));
}
