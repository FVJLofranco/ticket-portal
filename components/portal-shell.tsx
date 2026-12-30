"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, LogOut, PanelLeft, PlusCircle, Settings, Ticket } from "lucide-react";
import { api } from "@/lib/api";
import { initials } from "@/lib/tickets";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationBell, NotificationsProvider, useNotifications } from "@/components/notifications";
import type { SessionUser } from "@/types/ticketing";

type PortalUser = SessionUser["user"] | null;

const UserContext = createContext<PortalUser>(null);

export const usePortalUser = () => useContext(UserContext);

// Admins and agents work on tickets; users only raise and follow them
export const isStaffRole = (role?: string | null) => role === "Admin";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/tickets", label: "Tickets", icon: Ticket },
  { href: "/tickets/new", label: "New ticket", icon: PlusCircle },
];

// Only admins see these
const ADMIN_NAV = [
  { href: "/settings", label: "Ticketing setup", icon: Settings },
];

// Whether the desktop sidebar is folded down to icons; remembered in the browser
function subscribeCollapsed(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("sidebar-collapsed", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("sidebar-collapsed", onChange);
  };
}
const getCollapsed = () => {
  try {
    return localStorage.getItem("sidebarCollapsed") === "1";
  } catch {
    return false;
  }
};
const setCollapsedValue = (value: boolean) => {
  try {
    localStorage.setItem("sidebarCollapsed", value ? "1" : "0");
  } catch {
    // not remembered in private mode
  }
  window.dispatchEvent(new Event("sidebar-collapsed"));
};

function TicketsBadge({ collapsed }: { collapsed: boolean }) {
  const { total } = useNotifications();
  if (total === 0) return null;
  return (
    <span
      className={`ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold leading-none text-white ${
        collapsed ? "md:absolute md:right-1 md:top-0.5 md:ml-0 md:h-4 md:min-w-4 md:px-0.5 md:text-[9px]" : ""
      }`}
    >
      {total > 99 ? "99+" : total}
    </span>
  );
}

export function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<PortalUser>(null);
  const [loaded, setLoaded] = useState(false);
  const collapsed = useSyncExternalStore(subscribeCollapsed, getCollapsed, () => false);

  useEffect(() => {
    api
      .get("/me")
      .then((res) => setUser(res.data?.user ?? null))
      .catch(() => setUser(null))
      .finally(() => setLoaded(true));
  }, []);

  const logout = async () => {
    try {
      await api.post("/logout");
    } finally {
      window.location.assign("/login");
    }
  };

  const isActive = (href: string) =>
    href === "/tickets" ? pathname.startsWith("/tickets") && pathname !== "/tickets/new" : pathname === href;

  const iconBtn =
    "grid h-9 w-9 place-items-center rounded-lg border border-nav-line text-nav-fg transition-colors hover:border-gold";

  return (
    <NotificationsProvider enabled={Boolean(user)}>
    <div className="flex h-dvh flex-col md:flex-row">
      {/* Sidebar on wide screens, top bar on narrow ones */}
      <aside className={`nav-shell flex shrink-0 flex-col md:transition-[width] md:duration-200 ${collapsed ? "md:w-16" : "md:w-64"}`}>
        <div className={`flex items-center justify-between gap-2 px-4 py-3 md:py-5 ${collapsed ? "md:justify-center md:px-0" : ""}`}>
          <Link href="/dashboard" title="Cloud Ticket" className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Cloudsteps" className={`h-8 w-auto ${collapsed ? "md:w-8 md:object-cover md:object-left" : ""}`} />
            <span className={`font-light text-nav-line ${collapsed ? "md:hidden" : ""}`}>/</span>
            <span className={collapsed ? "md:hidden" : ""}>Cloud Ticket</span>
          </Link>
          <div className="flex items-center gap-2">
            {/* On wide screens the bell lives in the top bar of the page area */}
            <NotificationBell className="md:hidden" />
            <div className="flex gap-2 md:hidden">
              <ThemeToggle className="!border-nav-line !text-nav-fg" />
              <button onClick={logout} aria-label="Sign out" className={iconBtn}>
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:pb-0">
          {[...NAV, ...(user?.Role === "Admin" ? ADMIN_NAV : [])].map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              title={collapsed ? label : undefined}
              className={`nav-link relative ${isActive(href) ? "active" : ""} ${collapsed ? "md:justify-center md:px-0" : ""}`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className={collapsed ? "md:hidden" : ""}>{label}</span>
              {href === "/tickets" && <TicketsBadge collapsed={collapsed} />}
            </Link>
          ))}
        </nav>

        {/* Who is signed in gets the full width; the actions sit on their own row below */}
        <div className={`hidden space-y-3 border-t border-nav-line md:block ${collapsed ? "p-2" : "p-4"}`}>
          {user && (
            <div className={`flex items-center gap-3 ${collapsed ? "justify-center" : ""}`}>
              <div
                title={collapsed ? `${user.UserName} (${user.Role})` : undefined}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold text-sm font-bold text-[#1a2433]"
              >
                {initials(user.UserName ?? "?")}
              </div>
              <div className={`min-w-0 flex-1 leading-snug ${collapsed ? "hidden" : ""}`}>
                <p className="break-words text-sm font-semibold">{user.UserName}</p>
                {user.CompanyName && <p className="break-words text-xs text-nav-muted">{user.CompanyName}</p>}
                <p className="text-xs text-gold">{user.Role}</p>
              </div>
            </div>
          )}
          <div className={`flex gap-2 ${collapsed ? "flex-col items-center" : ""}`}>
            <button
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className={`flex h-9 items-center justify-center gap-2 rounded-lg border border-nav-line text-sm text-nav-fg transition-colors hover:border-gold ${collapsed ? "w-9" : "flex-1"}`}
            >
              <LogOut className="h-4 w-4" /> {!collapsed && "Sign out"}
            </button>
            <ThemeToggle className="!border-nav-line !text-nav-fg" />
          </div>
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Top bar (wide screens): sidebar toggle on the left, notifications on the right */}
        <header className="hidden h-14 shrink-0 items-center justify-between border-b border-line bg-card px-4 md:flex">
          <button
            onClick={() => setCollapsedValue(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="grid h-9 w-9 place-items-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-fg"
          >
            <PanelLeft className="h-5 w-5" />
          </button>
          <NotificationBell align="right" className="!border-line !text-fg" />
        </header>
        <UserContext.Provider value={user}>
          <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden">{loaded ? children : null}</main>
        </UserContext.Provider>
      </div>
    </div>
    </NotificationsProvider>
  );
}
