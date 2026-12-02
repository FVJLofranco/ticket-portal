// Tinted pills that read well on both the light and the dark theme
const STATUS: Record<string, string> = {
  New: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  Open: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  "In Progress": "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  "On Hold": "bg-slate-500/15 text-slate-600 dark:text-slate-300",
  Resolved: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  Closed: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-300",
};

const PRIORITY: Record<string, string> = {
  Low: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
  Medium: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-300",
  High: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  Critical: "bg-red-500/15 text-red-700 dark:text-red-300",
};

function Pill({ text, className }: { text: string; className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${className ?? "bg-hover text-muted"}`}>
      {text || "-"}
    </span>
  );
}

export function StatusBadge({ value }: { value: string }) {
  return <Pill text={value} className={STATUS[value]} />;
}

export function PriorityBadge({ value }: { value: string }) {
  return <Pill text={value} className={PRIORITY[value]} />;
}
