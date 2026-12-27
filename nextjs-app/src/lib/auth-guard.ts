import "server-only";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

export async function requireSession() {
  return (await getSession()) ?? redirect("/login");
}

/** For pages that only the workspace owner may open. */
export async function requireOwner() {
  const session = await requireSession();
  if (session.role !== "OWNER") redirect("/dashboard");
  return session;
}
