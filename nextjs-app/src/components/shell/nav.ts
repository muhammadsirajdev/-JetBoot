import { BarChart3, BookOpen, Bot, Code, FlaskConical, Inbox, LayoutDashboard, MessagesSquare, Settings, Users } from "lucide-react";

type Item = { href: string; label: string; icon: typeof Inbox; ownerOnly?: boolean };

/** Grouped by the job someone came to do. */
export const navGroups: { label?: string; items: Item[] }[] = [
  { items: [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard }] },
  {
    label: "Support",
    items: [
      { href: "/dashboard/support", label: "Inbox", icon: Inbox },
      { href: "/dashboard/chats", label: "Conversations", icon: MessagesSquare },
      { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    label: "Chatbot",
    items: [
      { href: "/dashboard/documents", label: "Knowledge", icon: BookOpen, ownerOnly: true },
      { href: "/dashboard/widget", label: "Appearance", icon: Bot, ownerOnly: true },
      { href: "/dashboard/playground", label: "Playground", icon: FlaskConical, ownerOnly: true },
      { href: "/dashboard/install", label: "Install", icon: Code, ownerOnly: true },
    ],
  },
  {
    label: "Workspace",
    items: [
      { href: "/dashboard/members", label: "Team", icon: Users, ownerOnly: true },
      { href: "/dashboard/settings", label: "Settings", icon: Settings },
    ],
  },
];
