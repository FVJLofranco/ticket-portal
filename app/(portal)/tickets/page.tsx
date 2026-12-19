"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Paperclip, Plus, Search, Trash2, UserX } from "lucide-react";
import { api, apiError } from "@/lib/api";
import { PriorityBadge, StatusBadge } from "@/components/badges";
import { isStaffRole, usePortalUser } from "@/components/portal-shell";
import { usePolling } from "@/lib/use-polling";
import { useNotifications } from "@/components/notifications";
import { daysUntilDue, dueLabel, initials, isClosed, isDueSoon, timeAgo } from "@/lib/tickets";
import type { Ticket } from "@/types/ticketing";

type Queue = "all" | "open" | "mine" | "others" | "unassigned" | "due-soon" | "overdue" | "due-today" | "due-week" | "closed";

const PRIORITY_STRIPE: Record<string, string> = {
  Critical: "border-l-red-500",
  High: "border-l-orange-400",
  Medium: "border-l-yellow-400",
  Low: "border-l-sky-300",
};
const PRIORITY_RANK: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };

const names = (t: Ticket): string[] => (t.Assignees ?? []).map((a) => a.UserName);

export default function TicketListPage() {
  // useSearchParams needs a Suspense boundary
  return (
    <Suspense fallback={null}>
      <TicketList />
    </Suspense>
  );
}

function TicketList() {
  const router = useRouter();
  const search = useSearchParams();
  const user = usePortalUser();
  const staff = isStaffRole(user?.Role);
  const { unread } = useNotifications();
  const isAdmin = user?.Role === "Admin";
  const me = user?.UserName ?? "";

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"newest" | "updated" | "due" | "priority">("newest");

  // Filters live in the URL so dashboard links and the back button work
  const queue = (search.get("queue") as Queue) || "open";
  const status = search.get("status") ?? "";
  const assignee = search.get("assignee") ?? "";

  const setFilter = (next: Partial<{ queue: string; status: string; assignee: string }>) => {
    const p = new URLSearchParams(search.toString());
    Object.entries(next).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    router.replace(`/tickets${p.toString() ? `?${p}` : ""}`);
  };

  useEffect(() => {
    api
      .post("/get-ticket-list")
      .then((res) => setTickets(res.data?.Tickets ?? []))
      .catch((err) => setError(apiError(err, "Failed to load tickets.")))
      .finally(() => setLoading(false));
  }, []);

  const remove = async (t: Ticket) => {
    if (!window.confirm(`Delete ticket ${t.TicketNo} (${t.Title})? This cannot be undone.`)) return;
    try {
      setError(null);
      await api.post("/delete-ticket", { TicketNo: t.TicketNo });
      setTickets((list) => list.filter((x) => x.TicketNo !== t.TicketNo));
    } catch (err) {
      setError(apiError(err, "Failed to delete the ticket."));
    }
  };

  // New tickets, assignments and status changes show up without a reload
  usePolling(async () => {
    const res = await api.post("/get-ticket-list");
    setTickets(res.data?.Tickets ?? []);
  }, 30_000);

  const inQueue = (t: Ticket, q: Queue): boolean => {
    switch (q) {
      case "open": return !isClosed(t);
      case "closed": return isClosed(t);
      case "mine": return !isClosed(t) && names(t).includes(me);
      case "others": return !isClosed(t) && names(t).length > 0 && !names(t).includes(me);
      case "unassigned": return !isClosed(t) && names(t).length === 0;
      case "due-soon": return isDueSoon(t);
      case "overdue": return !isClosed(t) && daysUntilDue(t.DueDate) !== null && (daysUntilDue(t.DueDate) as number) < 0;
      case "due-today": return !isClosed(t) && daysUntilDue(t.DueDate) === 0;
      case "due-week": {
        const d = daysUntilDue(t.DueDate);
        // up to the coming Sunday
        const untilSunday = (7 - (new Date().getDay() || 7));
        return !isClosed(t) && d !== null && d >= 0 && d <= untilSunday;
      }
      default: return true;
    }
  };

  const chips: { key: Queue; label: string; staffOnly?: boolean; tone?: string }[] = [
    { key: "open", label: "Open tickets" },
    { key: "mine", label: "Assigned to me", staffOnly: true },
    { key: "others", label: "Assigned to others", staffOnly: true },
    { key: "unassigned", label: "Unassigned", staffOnly: true },
    { key: "due-soon", label: "Due soon", tone: "amber" },
    { key: "overdue", label: "Overdue", tone: "red" },
    { key: "closed", label: "Closed" },
    { key: "all", label: "All" },
  ];

  const people = useMemo(() => [...new Set(tickets.flatMap((t) => names(t)))].sort(), [tickets]);
  const statuses = useMemo(() => [...new Set(tickets.map((t) => t.TicketStatus))], [tickets]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tickets
      .filter((t) => inQueue(t, queue))
      .filter((t) => !status || t.TicketStatus === status)
      .filter((t) => !assignee || names(t).includes(assignee))
      .filter(
        (t) =>
          !q ||
          [t.TicketNo, t.Title, t.Description, t.Category, t.CreatedBy, t.CreatedByCompany, t.AssignedTo]
            .some((v) => v.toLowerCase().includes(q)),
      );

    const byNo = (a: Ticket, b: Ticket) => b.TicketNo.localeCompare(a.TicketNo, undefined, { numeric: true });
    return list.sort((a, b) => {
      if (sort === "updated") return (b.UpdatedAt ?? "").localeCompare(a.UpdatedAt ?? "") || byNo(a, b);
      if (sort === "due") return (a.DueDate || "9999").localeCompare(b.DueDate || "9999") || byNo(a, b);
      if (sort === "priority") return (PRIORITY_RANK[a.Priority] ?? 9) - (PRIORITY_RANK[b.Priority] ?? 9) || byNo(a, b);
      return byNo(a, b);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickets, queue, status, assignee, query, sort, me]);

  const select = "rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-gold";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 sm:p-6">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Tickets</h1>
          <p className="text-sm text-muted">{filtered.length} of {tickets.length} shown</p>
        </div>
        <Link href="/tickets/new" className="flex items-center gap-1.5 rounded-lg bg-btn px-4 py-2 text-sm font-semibold text-btn-fg hover:opacity-90">
          <Plus className="h-4 w-4" /> Add ticket
        </Link>
      </div>

      {/* Queues with live counts */}
      <div className="flex shrink-0 flex-wrap gap-2">
        {chips
          .filter((c) => staff || !c.staffOnly)
          .map((c) => {
            const count = tickets.filter((t) => inQueue(t, c.key)).length;
            const active = queue === c.key;
            const tone =
              c.tone === "red" ? "border-red-500/40 text-red-600 dark:text-red-300" : c.tone === "amber" ? "border-amber-500/40 text-amber-600 dark:text-amber-300" : "border-line text-fg";
            return (
              <button
                key={c.key}
                onClick={() => setFilter({ queue: c.key === "open" ? "" : c.key })}
                className={`rounded-md border px-3 py-1.5 text-sm transition-colors ${
                  active ? "border-gold bg-btn text-btn-fg" : `bg-card hover:bg-hover ${tone}`
                }`}
              >
                {c.label} <span className="ml-1 font-semibold">{count}</span>
              </button>
            );
          })}
      </div>

      <div className="flex shrink-0 flex-wrap gap-3">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ticket no., title, description, person, company…"
            className="w-full rounded-lg border border-line bg-bg py-2 pl-9 pr-3 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30"
          />
        </div>
        <select value={status} onChange={(e) => setFilter({ status: e.target.value })} className={select}>
          <option value="">Any status</option>
          {statuses.map((s) => <option key={s}>{s}</option>)}
        </select>
        {staff && (
          <select value={assignee} onChange={(e) => setFilter({ assignee: e.target.value })} className={select}>
            <option value="">Any assignee</option>
            {people.map((p) => <option key={p}>{p}</option>)}
          </select>
        )}
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={select}>
          <option value="newest">Newest first</option>
          <option value="updated">Recently updated</option>
          <option value="due">Due date</option>
          <option value="priority">Priority</option>
        </select>
      </div>

      {error && <p className="shrink-0 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-300">{error}</p>}

      {/* Only this list scrolls */}
      <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-line bg-card shadow-card">
        {loading ? (
          <p className="py-12 text-center text-muted">Loading tickets…</p>
        ) : filtered.length === 0 ? (
          <p className="py-12 text-center text-muted">No tickets found.</p>
        ) : (
          <ul>
            {filtered.map((t) => <Row key={t.TicketNo} t={t} staff={staff} unread={unread(t.TicketNo)} onDelete={isAdmin ? remove : undefined} />)}
          </ul>
        )}
      </div>
    </div>
  );
}

function Row({ t, staff, unread, onDelete }: { t: Ticket; staff: boolean; unread: number; onDelete?: (t: Ticket) => void }) {
  const due = dueLabel(t);
  const dueTone = due.tone === "red" ? "text-red-600 font-semibold" : due.tone === "amber" ? "text-amber-600 font-medium" : "text-muted";
  const overdue = t.IsOverdue;

  return (
    <li className={`flex items-center border-b border-l-4 border-line last:border-b-0 ${PRIORITY_STRIPE[t.Priority] ?? "border-l-line"} ${overdue ? "bg-red-500/5" : "hover:bg-hover"}`}>
      <Link href={`/tickets/${encodeURIComponent(t.TicketNo)}`} className="flex min-w-0 flex-1 flex-col gap-2 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className={`truncate ${unread > 0 ? "font-bold" : "font-medium"}`}>{t.Title}</span>
            {unread > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold leading-none text-white" title={`${unread} unread message${unread === 1 ? "" : "s"}`}>
                {unread}
              </span>
            )}
            {t.CreatedBy && <span className="text-xs text-muted">by {t.CreatedBy}</span>}
            <span className="text-xs font-medium text-accent">#{t.TicketNo}</span>
            {t.AttachmentCount > 0 && (
              <span className="inline-flex items-center gap-0.5 text-xs text-muted"><Paperclip className="h-3 w-3" />{t.AttachmentCount}</span>
            )}
          </p>
          {t.Description && <p className="mt-0.5 truncate text-sm text-muted">{t.Description}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs lg:justify-end">
          <span className="text-muted">{t.Category}</span>
          <StatusBadge value={t.TicketStatus} />
          <PriorityBadge value={t.Priority} />
          <span className={dueTone}>{due.text}</span>
          <span className="hidden text-muted xl:inline">{timeAgo(t.UpdatedAt)}</span>
          {t.AssignedTo ? (
            <span className="inline-flex items-center gap-1.5 text-fg">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent-soft text-[10px] font-semibold text-accent">{initials(names(t)[0] ?? t.AssignedTo)}</span>
              {t.AssignedTo}
            </span>
          ) : (
            staff && (
              <span className="inline-flex items-center gap-1 font-semibold text-red-600">
                <UserX className="h-3.5 w-3.5" /> UNASSIGNED
              </span>
            )
          )}
        </div>
      </Link>
      {onDelete && (
        <button
          onClick={() => onDelete(t)}
          title={`Delete ${t.TicketNo}`}
          aria-label={`Delete ${t.TicketNo}`}
          className="mr-3 shrink-0 rounded-lg p-2 text-muted hover:bg-red-500/10 hover:text-red-600"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </li>
  );
}
