import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// Validate invite token — used by accept-invite page
export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  const invite = await db.invite.findUnique({ where: { token } });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) {
    return NextResponse.json({ error: "Invalid or expired invite" }, { status: 404 });
  }

  const org = await db.organization.findUnique({ where: { id: invite.orgId } });

  return NextResponse.json({ email: invite.email, orgName: org?.name });
}
