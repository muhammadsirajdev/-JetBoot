"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSession } from "@/lib/session";

export async function acceptInvite(token: string, formData: FormData) {
  const name = (formData.get("name") as string)?.trim();
  const password = formData.get("password") as string;

  const base = `/invite/${token}`;

  if (!name || !password || password.length < 6) {
    redirect(`${base}?error=Name+and+password+(min+6+chars)+are+required`);
  }

  const invite = await db.invite.findUnique({ where: { token } });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) {
    redirect(`${base}?error=This+invite+link+is+invalid+or+has+expired`);
  }

  const existing = await db.user.findUnique({ where: { email: invite.email } });
  if (existing) {
    redirect(`${base}?error=An+account+with+this+email+already+exists`);
  }

  const hashed = await bcrypt.hash(password, 12);

  const user = await db.user.create({
    data: { orgId: invite.orgId, email: invite.email, name, password: hashed, role: "MEMBER" },
  });

  await db.invite.update({ where: { id: invite.id }, data: { usedAt: new Date() } });

  await createSession({ userId: user.id, orgId: invite.orgId, role: "MEMBER", email: user.email });
  redirect("/dashboard");
}
