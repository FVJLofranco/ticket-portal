"use client";

import { useEffect, useMemo, useState } from "react";
import { useToastSync } from "@/components/toast";
import { PAGE, PAGE_HEADER, SCROLL_PAGE } from "@/lib/layout";
import Link from "next/link";
import { api, apiError } from "@/lib/api";
import { isStaffRole, usePortalUser } from "@/components/portal-shell";
import { usePolling } from "@/lib/use-polling";
import type { CountItem, Dashboard } from "@/types/ticketing";

const STATUS_COLORS: Record<string, string> = {
  New: "#38bdf8",
  Open: "#3b82f6",
  "In Progress": "#f59e0b",
  "On Hold": "#94a3b8",
  Resolved: "#22c55e",
  Closed: "#64748b",
};
const FALLBACK_COLORS = ["#6366f1", "#ec4899", "#14b8a6", "#a855f7", "#f97316"];

const monthValue = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

// The first month the dashboard offers; earlier months are never listed
const FIRST_MONTH = new Date(2027, 0, 1);

// Newest first: this month back to FIRST_MONTH, at most a year of them
function monthOptions() {
  const now = new Date();
  return Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - i, 1))
    .filter((d) => d >= FIRST_MONTH)
    .map((d) => ({ value: monthValue(d), label: d.toLocaleDateString(undefined, { month: "short", year: "numeric" }) }));
}

export default function DashboardPage() {
  const user = usePortalUser();
  const isAdmin = user?.Role === "Admin";
  const staff = isStaffRole(user?.Role);

  const [month, setMonth] = useState(""); // blank = all time
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  useToastSync({ error });

  useEffect(() => {
    let cancelled = false;
    api
      .post("/get-dashboard", { Month: month })
      .then((res) => !cancelled && (setData(res.data), setError(null)))
      .catch((err) => !cancelled && setError(apiError(err, "Failed to load the dashboard.")));
    return () => {
      cancelled = true;
    };
  }, [month]);

  const months = useMemo(() => monthOptions(), []);

  usePolling(async () => {
    const res = await api.post("/get-dashboard", { Month: month });
    setData(res.data);
  }, 60_000);

  return (
    <div className={SCROLL_PAGE}>
    <div className={PAGE}>
      <div className={PAGE_HEADER}>
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="text-sm text-muted">
            {isAdmin ? "All tickets" : staff ? "Your queue and the unassigned tickets" : "Your tickets"}
          </p>
        </div>
        <select
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-gold"
        >
          <option value="">All time</option>
          {months.map((m) => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
      </div>

      {!data && !error && <p className="py-10 text-center text-muted">Loading dashboard…</p>}

      {data && (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <Panel title="Ticket status" className="lg:col-span-1">
              <StatusDonut total={data.Total} items={data.ByStatus} />
            </Panel>
            <Panel title="Frequent issues">
              <Bars items={data.ByCategory} total={data.Total} empty="No tickets in this period." />
            </Panel>
            <Panel title={isAdmin || staff ? "Tickets by company" : "Your company"}>
              <Bars items={data.ByCompany} total={data.Total} empty="No tickets in this period." percent />
            </Panel>
          </div>

          <h2 className="group-title">Ticket details</h2>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <Tile value={data.DueToday} label="Due today" tone="text-sky-600" href="/tickets?queue=due-today" />
            <Tile value={data.DueThisWeek} label="Due this week" tone="text-emerald-600" href="/tickets?queue=due-week" />
            <Tile value={data.Overdue} label="Overdue" tone="text-red-600" href="/tickets?queue=overdue" />
            <Tile value={data.Unassigned} label="Unassigned" tone="text-amber-600" href="/tickets?queue=unassigned" />
            <Tile
              value={data.AvgResponseHours ? `${data.AvgResponseHours}` : "-"}
              unit={data.AvgResponseHours ? "hrs" : undefined}
              label="Average response time"
              tone="text-fg"
            />
          </div>

          {data.Budget && (
            <>
              <h2 className="group-title">Ticket budget</h2>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                <Tile
                  value={data.Budget.AvailableHours}
                  unit="hrs"
                  label={data.Budget.NextExpiry ? `Hours left (next expiry ${data.Budget.NextExpiry})` : "Hours left"}
                  tone={data.Budget.AvailableHours > 0 ? "text-emerald-600" : "text-red-600"}
                />
              </div>
              {data.Budget.Enforced && data.Budget.AvailableHours <= 0 && (
                <p className="text-sm text-red-600">The budget is used up, so new tickets cannot be created until a new voucher is added.</p>
              )}
            </>
          )}
        </>
      )}
    </div>
    </div>
  );
}

function Panel({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-line bg-card p-4 shadow-card ${className}`}>
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Tile({ value, unit, label, tone, href }: { value: number | string; unit?: string; label: string; tone: string; href?: string }) {
  const body = (
    <div className="lift rounded-xl border border-line bg-card p-5 text-center shadow-card">
      <p className={`text-3xl font-bold ${tone}`}>
        {value}
        {unit && <span className="ml-1 text-base font-semibold">{unit}</span>}
      </p>
      <p className="mt-1 text-sm text-muted">{label}</p>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

function StatusDonut({ total, items }: { total: number; items: CountItem[] }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="var(--bg-hover)" strokeWidth="20" />
          {total > 0 &&
            items.map((item, i) => {
              if (!item.Count) return null;
              const length = (item.Count / total) * circumference;
              const color = STATUS_COLORS[item.Name] ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length];
              const circle = (
                <circle
                  key={item.Name}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={color}
                  strokeWidth="20"
                  strokeDasharray={`${length} ${circumference - length}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += length;
              return circle;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold">{total}</span>
          <span className="text-xs text-muted">Tickets</span>
        </div>
      </div>
      <ul className="min-w-36 flex-1 space-y-1.5 text-sm">
        {items.map((item, i) => (
          <li key={item.Name} className="flex items-center justify-between gap-3">
            <Link href={`/tickets?status=${encodeURIComponent(item.Name)}`} className="flex items-center gap-2 hover:underline">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLORS[item.Name] ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length] }} />
              {item.Name}
            </Link>
            <span className="font-semibold">{item.Count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bars({ items, total, empty, percent }: { items: CountItem[]; total: number; empty: string; percent?: boolean }) {
  const sorted = [...items].sort((a, b) => b.Count - a.Count).slice(0, 6);
  const max = sorted[0]?.Count ?? 0;
  if (!sorted.length) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;

  return (
    <ul className="space-y-3">
      {sorted.map((item) => (
        <li key={item.Name} className="grid grid-cols-[minmax(0,7rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate">{item.Name}</span>
          <span className="h-2 overflow-hidden rounded-full bg-hover">
            <span className="block h-full rounded-full bg-gold" style={{ width: `${max ? (item.Count / max) * 100 : 0}%` }} />
          </span>
          <span className="w-10 text-right font-semibold">
            {percent && total ? `${Math.round((item.Count / total) * 100)}%` : item.Count}
          </span>
        </li>
      ))}
    </ul>
  );
}
