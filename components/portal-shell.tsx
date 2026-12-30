"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, LogOut, PlusCircle, Settings, Ticket } from "lucide-react";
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

function TicketsBadge() {
  const { total } = useNotifications();
  if (total === 0) return null;
  return (
    <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold leading-none text-white">
      {total > 99 ? "99+" : total}
    </span>
  );
}

export function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<PortalUser>(null);
  const [loaded, setLoaded] = useState(false);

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
      <aside className="nav-shell flex shrink-0 flex-col md:w-64">
        <div className="flex items-center justify-between gap-2 px-4 py-3 md:py-5">
          <Link href="/dashboard" className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Cloudsteps" className="h-8 w-auto" />
            <span className="font-light text-nav-line">/</span>
            <span>Cloud Ticket</span>
          </Link>
          <div className="flex items-center gap-2">
            <NotificationBell />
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
            <Link key={href} href={href} className={`nav-link ${isActive(href) ? "active" : ""}`}>
              <Icon className="h-4 w-4" /> {label}
              {href === "/tickets" && <TicketsBadge />}
            </Link>
          ))}
        </nav>

        {/* Who is signed in gets the full width; the actions sit on their own row below */}
        <div className="hidden space-y-3 border-t border-nav-line p-4 md:block">
          {user && (
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold text-sm font-bold text-[#1a2433]">
                {initials(user.UserName ?? "?")}
              </div>
              <div className="min-w-0 flex-1 leading-snug">
                <p className="break-words text-sm font-semibold">{user.UserName}</p>
                {user.CompanyName && <p className="break-words text-xs text-nav-muted">{user.CompanyName}</p>}
                <p className="text-xs text-gold">{user.Role}</p>
              </div>
            </div>
          )}
          <div className="flex gap-2">
            <button onClick={logout} className="flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border border-nav-line text-sm text-nav-fg transition-colors hover:border-gold">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
            <ThemeToggle className="!border-nav-line !text-nav-fg" />
          </div>
        </div>
      </aside>

      <UserContext.Provider value={user}>
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden">{loaded ? children : null}</main>
      </UserContext.Provider>
    </div>
    </NotificationsProvider>
  );
}
