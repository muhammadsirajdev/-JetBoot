import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { requireSession } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { getTimeZone } from "@/lib/timezone";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const [org, user, timeZone, cookieStore] = await Promise.all([
    db.organization.findUnique({ where: { id: session.orgId } }),
    db.user.findUnique({ where: { id: session.userId }, select: { name: true } }),
    getTimeZone(),
    cookies(),
  ]);
  if (!org) redirect("/login");

  return (
    <AppShell
      orgName={org.name}
      user={{ name: user?.name ?? session.email, email: session.email, isOwner: session.role === "OWNER" }}
      initialCollapsed={cookieStore.get("sidebar")?.value === "collapsed"}
      timeZone={timeZone}
    >
      {children}
    </AppShell>
  );
}
