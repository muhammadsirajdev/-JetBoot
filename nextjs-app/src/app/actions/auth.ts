"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, deleteSession } from "@/lib/session";

const registerSchema = z.object({
  orgName: z.string().min(2),
  name: z.string().min(2),
  email: z.email(),
  password: z.string().min(8),
});

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

async function uniqueSlug(base: string) {
  let slug = slugify(base);
  let i = 0;
  while (await db.organization.findUnique({ where: { slug } })) {
    slug = `${slugify(base)}-${++i}`;
  }
  return slug;
}

export async function register(
  _prev: { error?: string } | null,
  formData: FormData
) {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: "Invalid input. Check all fields." };
  }

  const { orgName, name, email, password } = parsed.data;

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return { error: "An account with that email already exists." };

  const hash = await bcrypt.hash(password, 12);
  const slug = await uniqueSlug(orgName);

  const org = await db.organization.create({
    data: {
      name: orgName,
      slug,
      users: {
        create: { name, email, password: hash, role: "OWNER" },
      },
    },
    include: { users: true },
  });

  const user = org.users[0];
  await createSession({ userId: user.id, orgId: org.id, role: "OWNER", email });
  redirect("/dashboard");
}

export async function login(
  _prev: { error?: string } | null,
  formData: FormData
) {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid email or password." };

  const { email, password } = parsed.data;
  const user = await db.user.findUnique({ where: { email } });
  if (!user) return { error: "Invalid email or password." };

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return { error: "Invalid email or password." };

  await createSession({
    userId: user.id,
    orgId: user.orgId,
    role: user.role as "OWNER" | "MEMBER",
    email,
  });
  redirect("/dashboard");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
