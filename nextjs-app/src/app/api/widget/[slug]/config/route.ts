import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveTheme } from "@/lib/widget-theme";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const org = await db.organization.findUnique({ where: { slug } });
  if (!org) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // widget.js reads the brand colour from the customer's own website, so other origins may read this.
  return NextResponse.json(
    { orgId: org.id, orgName: org.name, ...resolveTheme(org.widgetTheme) },
    { headers: { "Access-Control-Allow-Origin": "*" } }
  );
}
