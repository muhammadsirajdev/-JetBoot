"use client";

import { LoaderCircle, LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import { logout } from "@/app/actions/auth";
import { Logo, LogoMark } from "@/components/logo";
import { buttonClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { navGroups } from "./nav";

type Props = {
  orgName: string;
  user: { name: string; email: string; isOwner: boolean };
  initialCollapsed: boolean;
  timeZone: string;
  children: ReactNode;
};

const saveCookie = (name: string, value: string) => {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
};

export function AppShell({ orgName, user, initialCollapsed, timeZone, children }: Props) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const drawer = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  // The server renders dates and daily charts, so it needs the viewer's time zone.
  useEffect(() => {
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (local === timeZone) return;
    saveCookie("tz", local);
    router.refresh();
  }, [timeZone, router]);

  function toggle() {
    saveCookie("sidebar", collapsed ? "open" : "collapsed");
    setCollapsed(!collapsed);
  }

  return (
    <div className="flex h-dvh flex-col md:flex-row">
      <a href="#main" className={buttonClass({ variant: "primary" }, "sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50")}>
        Skip to content
      </a>

      <div className="flex h-13 shrink-0 items-center justify-between border-b border-line px-4 md:hidden">
        <Logo />
        <button type="button" aria-label="Open menu" className={buttonClass({ variant: "ghost", size: "icon" })} onClick={() => drawer.current?.showModal()}>
          <Menu size={18} aria-hidden />
        </button>
      </div>

      <aside className={cn("hidden shrink-0 flex-col transition-[width] duration-150 md:flex", collapsed ? "w-15" : "w-58")}>
        <div className={cn("flex h-14 items-center", collapsed ? "justify-center" : "justify-between pr-2 pl-5")}>
          {!collapsed && <Logo />}
          <button
            type="button"
            onClick={toggle}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={buttonClass({ variant: "ghost", size: "icon" }, collapsed ? "group" : undefined)}
          >
            {collapsed ? (
              <>
                <LogoMark className="group-hover:hidden group-focus-visible:hidden" />
                <PanelLeftOpen size={16} aria-hidden className="hidden group-hover:block group-focus-visible:block" />
              </>
            ) : (
              <PanelLeftClose size={16} aria-hidden />
            )}
          </button>
        </div>
        <SidebarContent orgName={orgName} user={user} collapsed={collapsed} />
      </aside>

      <dialog
        ref={drawer}
        aria-label="Menu"
        onClick={(e) => { if (e.target === e.currentTarget) drawer.current?.close(); }}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r border-line bg-canvas p-0 text-ink"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-13 items-center justify-between pr-3 pl-5">
            <Logo />
            <button type="button" aria-label="Close menu" className={buttonClass({ variant: "ghost", size: "icon" })} onClick={() => drawer.current?.close()}>
              <X size={18} aria-hidden />
            </button>
          </div>
          <SidebarContent orgName={orgName} user={user} onNavigate={() => drawer.current?.close()} />
        </div>
      </dialog>

      <main id="main" tabIndex={-1} className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-canvas outline-none md:border-l md:border-line">
        {children}
      </main>
      <Toaster position="bottom-right" theme="system" toastOptions={{ style: { background: "var(--surface)", color: "var(--ink)", borderColor: "var(--line-strong)", fontFamily: "inherit" } }} />
    </div>
  );
}

/**
 * Turns into a spinner while its page loads. This replaces a dashboard-wide loading.tsx, which made
 * filters and date ranges on the same page sometimes never finish loading (Next 16.2.7 to 16.2.12).
 */
function NavIcon({ icon: Icon, active }: { icon: typeof Menu; active: boolean }) {
  const { pending } = useLinkStatus();
  return pending ? (
    <LoaderCircle size={16} aria-hidden className="shrink-0 animate-spin" />
  ) : (
    <Icon size={16} strokeWidth={active ? 2.2 : 1.8} aria-hidden className="shrink-0" />
  );
}

function SidebarContent({ orgName, user, collapsed, onNavigate }: {
  orgName: string; user: Props["user"]; collapsed?: boolean; onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <>
      {!collapsed && (
        <p className="truncate px-5 pb-3 text-control text-muted" title={orgName}>{orgName}</p>
      )}
      <nav aria-label="Main" className="flex-1 space-y-5 overflow-y-auto px-3 py-1">
        {navGroups.map((group, i) => {
          const items = group.items.filter((item) => user.isOwner || !item.ownerOnly);
          if (items.length === 0) return null;
          return (
            <div key={i}>
              {group.label && !collapsed && <p className="px-2 pb-1 text-xs text-faint">{group.label}</p>}
              <ul className="space-y-0.5">
                {items.map(({ href, label, icon: Icon }) => {
                  const active = href === "/dashboard" ? pathname === href : pathname.startsWith(href);
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        aria-label={collapsed ? label : undefined}
                        title={collapsed ? label : undefined}
                        className={cn(
                          "flex h-8 items-center gap-2.5 rounded-md px-2 text-control font-medium transition-colors",
                          collapsed && "justify-center",
                          active ? "bg-surface text-ink shadow-[0_0_0_1px_var(--line)]" : "text-muted hover:bg-sunken hover:text-ink"
                        )}
                      >
                        <NavIcon icon={Icon} active={active} />
                        {!collapsed && label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className={cn("flex items-center gap-2 border-t border-line p-3", collapsed && "justify-center")}>
        {!collapsed && (
          <div className="min-w-0 flex-1 pl-2">
            <p className="truncate text-control font-medium">{user.name}</p>
            <p className="truncate text-xs text-faint">{user.isOwner ? "Owner" : "Support agent"}</p>
          </div>
        )}
        <form action={logout}>
          <button type="submit" aria-label="Sign out" title="Sign out" className={buttonClass({ variant: "ghost", size: "icon" })}>
            <LogOut size={16} aria-hidden />
          </button>
        </form>
      </div>
    </>
  );
}
