import type { Metadata } from "next";
import { LiveInbox } from "@/components/dashboard/LiveInbox";
import { requireSession } from "@/lib/auth-guard";

export const metadata: Metadata = { title: "Inbox" };

export default async function InboxPage() {
  await requireSession();
  return <LiveInbox />;
}
