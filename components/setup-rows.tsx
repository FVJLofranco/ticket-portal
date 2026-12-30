"use client";

import { useState } from "react";
import { Mail, Plus, Save, Trash2 } from "lucide-react";
import { api, apiError } from "@/lib/api";

export type Row = Record<string, string | number | boolean>;

export type Column = {
  key: string;
  label: string;
  type: "text" | "email" | "bool" | "select" | "number" | "date";
  options?: string[];
  // Cannot be changed once the row exists
  lockWhenSaved?: boolean;
  readOnly?: boolean;
  width?: string;
};

type Props = {
  kind: "User" | "Admin" | "Voucher";
  columns: Column[];
  rows: Row[];
  keyField: string; // UserName or EntryNo
  emptyRow: Row;
  addLabel: string;
  canShareLink?: boolean;
  // Returns a reason (e.g. "Expired") for rows that are shown in red, or null for a normal row
  flag?: (row: Row) => string | null;
  onChanged: () => void; // reload the setup
  onNotice: (message: string) => void;
  onError: (message: string) => void;
};

const cell =
  "w-full rounded-md border border-line bg-bg px-2 py-1.5 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30 disabled:cursor-not-allowed disabled:bg-hover disabled:text-muted";

// Rows of a setup table that are edited in place: change a cell, press Save on the row.
// The parent gives a new `key` after a reload so the drafts start again from what BC holds.
export function SetupRows({ kind, columns, rows, keyField, emptyRow, addLabel, canShareLink, flag, onChanged, onNotice, onError }: Props) {
  const [drafts, setDrafts] = useState<Row[]>(() => rows.map((r) => ({ ...r, _new: false, _dirty: false, _original: String(r[keyField] ?? "") })));
  const [busy, setBusy] = useState<number | null>(null);
  const [sharingAll, setSharingAll] = useState(false);

  const change = (index: number, key: string, value: string | number | boolean) =>
    setDrafts((d) => d.map((r, i) => (i === index ? { ...r, [key]: value, _dirty: true } : r)));

  const add = () => setDrafts((d) => [...d, { ...emptyRow, _new: true, _dirty: true }]);

  const save = async (index: number) => {
    const row = drafts[index];
    try {
      setBusy(index);
      // OriginalUserName lets BC rename a user or admin whose name was changed
      const payload: Row = { ...row, IsNew: Boolean(row._new), OriginalUserName: row._new ? "" : String(row._original ?? "") };
      delete payload._new;
      delete payload._dirty;
      delete payload._original;
      await api.post("/settings/row", { Kind: kind, Payload: payload });
      onNotice("Saved.");
      onChanged();
    } catch (err) {
      onError(apiError(err, "Failed to save."));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (index: number) => {
    const row = drafts[index];
    if (row._new) return setDrafts((d) => d.filter((_, i) => i !== index));
    if (!window.confirm(`Delete ${String(row[keyField])}?`)) return;
    try {
      setBusy(index);
      await api.delete("/settings/row", { data: { Kind: kind, Key: String(row._original ?? row[keyField]) } });
      onNotice("Deleted.");
      onChanged();
    } catch (err) {
      onError(apiError(err, "Failed to delete."));
    } finally {
      setBusy(null);
    }
  };

  const share = async (index: number) => {
    const row = drafts[index];
    try {
      setBusy(index);
      const res = await api.post("/settings/action", { Action: "SharePortalLink", Key: `${kind}:${String(row._original ?? row.UserName)}` });
      onNotice(res.data?.Message ?? "The portal link was sent.");
    } catch (err) {
      onError(apiError(err, "Failed to send the portal link."));
    } finally {
      setBusy(null);
    }
  };

  const shareAll = async () => {
    const label = kind === "Admin" ? "admins" : "users";
    if (!window.confirm(`Email the portal link to all active ${label}?`)) return;
    try {
      setSharingAll(true);
      const res = await api.post("/settings/action", { Action: "SharePortalLink", Key: `${kind}:*` });
      onNotice(res.data?.Message ?? "The portal link was sent.");
    } catch (err) {
      onError(apiError(err, "Failed to send the portal link."));
    } finally {
      setSharingAll(false);
    }
  };

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wider text-muted">
              {columns.map((c) => (
                <th key={c.key} className="px-1 pb-2 font-medium" style={c.width ? { width: c.width } : undefined}>
                  {c.label}
                </th>
              ))}
              <th className="px-1 pb-2" />
            </tr>
          </thead>
          <tbody>
            {drafts.map((row, i) => {
              const flagged = flag?.(row) ?? null;
              const expired = flagged !== null;
              return (
              <tr key={i} className={`align-middle ${expired ? "bg-red-500/10" : ""}`} title={flagged ?? undefined}>
                {columns.map((c) => {
                  const locked = c.readOnly || (c.lockWhenSaved && !row._new);
                  const value = row[c.key];
                  return (
                    <td key={c.key} className="px-1 py-1">
                      {c.type === "bool" ? (
                        <input type="checkbox" checked={Boolean(value)} onChange={(e) => change(i, c.key, e.target.checked)} />
                      ) : c.type === "select" ? (
                        <select value={String(value ?? "")} disabled={locked} onChange={(e) => change(i, c.key, e.target.value)} className={cell}>
                          {(c.options ?? []).map((o) => (
                            <option key={o}>{o}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={c.type === "number" ? "number" : c.type === "date" ? "date" : c.type === "email" ? "email" : "text"}
                          step={c.type === "number" ? "0.25" : undefined}
                          min={c.type === "number" ? 0 : undefined}
                          value={String(value ?? "")}
                          disabled={locked}
                          onChange={(e) => change(i, c.key, c.type === "number" ? Number(e.target.value) : e.target.value)}
                          className={`${cell} ${expired ? "!border-red-500/60 !text-red-500" : ""}`}
                        />
                      )}
                    </td>
                  );
                })}
                <td className="whitespace-nowrap px-1 py-1 text-right">
                  <button
                    type="button"
                    onClick={() => save(i)}
                    disabled={busy === i || !row._dirty}
                    title="Save"
                    className="mr-1 inline-grid h-8 w-8 place-items-center rounded-md bg-btn text-btn-fg hover:opacity-90 disabled:opacity-40"
                  >
                    <Save className="h-4 w-4" />
                  </button>
                  {canShareLink && !row._new && (
                    <button
                      type="button"
                      onClick={() => share(i)}
                      disabled={busy === i}
                      title="Email the portal link"
                      className="mr-1 inline-grid h-8 w-8 place-items-center rounded-md border border-line hover:bg-hover disabled:opacity-40"
                    >
                      <Mail className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    disabled={busy === i}
                    title="Delete"
                    className="inline-grid h-8 w-8 place-items-center rounded-md border border-line text-red-600 hover:bg-hover disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
              );
            })}
            {drafts.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="py-3 text-center text-muted">
                  Nothing here yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={add} className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-hover">
          <Plus className="h-4 w-4" /> {addLabel}
        </button>
        {canShareLink && (
          <button
            type="button"
            onClick={shareAll}
            disabled={sharingAll}
            title="Sends the portal link to every active person in this list"
            className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-hover disabled:opacity-60"
          >
            <Mail className="h-4 w-4" /> {sharingAll ? "Sending…" : `Email portal link to all ${kind === "Admin" ? "admins" : "users"}`}
          </button>
        )}
      </div>
    </div>
  );
}
