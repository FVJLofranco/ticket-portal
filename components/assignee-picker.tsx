"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import type { Agent } from "@/types/ticketing";

type Props = {
  people: Agent[];
  selected: string[];
  disabled?: boolean;
  onSave: (names: string[]) => void;
};

// A dropdown with a search box and one checkbox per person. The choice is saved when it is closed.
export function AssigneePicker({ people, selected, disabled, onSave }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>(selected);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const current = open ? draft : selected;
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);


  const close = () => {
    setOpen(false);
    setQuery("");
    const now = [...draftRef.current].sort();
    const before = [...selected].sort();
    if (now.join("|") !== before.join("|")) onSave(draftRef.current);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selected]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people.filter((p) => !q || `${p.UserName} ${p.Department} ${p.Role}`.toLowerCase().includes(q));
  }, [people, query]);

  const toggle = (name: string) =>
    setDraft((d) => (d.includes(name) ? d.filter((n) => n !== name) : [...d, name]));

  const summary = current.length === 0 ? "Unassigned" : current.length <= 2 ? current.join(", ") : `${current.length} people`;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (open) close();
          else {
            setDraft(selected);
            setOpen(true);
          }
        }}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-line bg-card px-3 py-2 text-left text-sm disabled:opacity-60"
      >
        <span className={current.length === 0 ? "text-muted" : ""}>{summary}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted" />
      </button>

      {open && (
        <div className="absolute z-20 mt-1 w-full min-w-64 rounded-lg border border-line bg-card p-2 shadow-card">
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-muted" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search people..."
              className="w-full rounded-md border border-line bg-transparent py-2 pl-8 pr-2 text-sm outline-none"
            />
          </div>
          <ul className="max-h-60 overflow-y-auto">
            {filtered.map((p) => (
              <li key={p.UserName}>
                <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-hover">
                  <input type="checkbox" checked={draft.includes(p.UserName)} onChange={() => toggle(p.UserName)} />
                  <span className="flex-1">
                    {p.UserName}
                    {p.Department && <span className="text-xs text-muted"> · {p.Department}</span>}
                  </span>
                  <span className="text-xs text-muted">{p.Role}</span>
                </label>
              </li>
            ))}
            {filtered.length === 0 && <li className="px-2 py-3 text-center text-sm text-muted">No one found.</li>}
          </ul>
          <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
            <button type="button" onClick={() => setDraft([])} className="text-xs text-muted hover:underline">
              Clear all
            </button>
            <button type="button" onClick={close} className="rounded-lg bg-btn px-3 py-1 text-xs font-semibold text-btn-fg hover:opacity-90">
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
