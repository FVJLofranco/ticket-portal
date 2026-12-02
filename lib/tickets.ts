import type { Ticket } from "@/types/ticketing";

export const CLOSED_STATUSES = ["Resolved", "Closed"];
export const ACTIVE_STATUSES = ["Open", "In Progress"];

export const isClosed = (t: Pick<Ticket, "TicketStatus">) => CLOSED_STATUSES.includes(t.TicketStatus);

// Days from today to the due date (negative = overdue). null without a due date.
export function daysUntilDue(dueDate: string): number | null {
  if (!dueDate) return null;
  const [y, m, d] = dueDate.split("-").map(Number);
  const due = new Date(y, m - 1, d).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((due - today) / 86_400_000);
}

export function isDueSoon(t: Ticket): boolean {
  if (isClosed(t)) return false;
  const days = daysUntilDue(t.DueDate);
  return days !== null && days >= 0 && days <= 2;
}

export function dueLabel(t: Ticket): { text: string; tone: "red" | "amber" | "muted" } {
  if (isClosed(t)) return { text: t.ResolvedAt ? "Resolved" : "Closed", tone: "muted" };
  const days = daysUntilDue(t.DueDate);
  if (days === null) return { text: "No due date", tone: "muted" };
  if (days < 0) return { text: `${-days}d overdue`, tone: "red" };
  if (days === 0) return { text: "Due today", tone: "amber" };
  if (days <= 2) return { text: `Due in ${days}d`, tone: "amber" };
  return { text: `Due in ${days}d`, tone: "muted" };
}

export function timeAgo(value?: string): string {
  if (!value) return "";
  const diff = Date.now() - new Date(value).getTime();
  if (Number.isNaN(diff)) return "";
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return months < 12 ? `${months}mo ago` : `${Math.floor(months / 12)}y ago`;
}

export const initials = (name: string) =>
  name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
