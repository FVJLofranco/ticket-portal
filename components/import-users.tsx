"use client";

import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { readSheet } from "read-excel-file/browser";
import { api, apiError } from "@/lib/api";

const HEADERS = ["User name", "Email", "User type", "Company", "Active"];

type Props = {
  onChanged: () => void;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
};

// Reads the filled-in template. Throws with the Excel row number when a cell is not usable.
async function readUsers(file: File) {
  const [header = [], ...lines] = await readSheet(file);
  const text = (v: unknown) => String(v ?? "").trim();
  if (HEADERS.some((h, i) => text(header[i]).toLowerCase() !== h.toLowerCase())) {
    throw new Error(`The columns must be: ${HEADERS.join(", ")}. Use the template.`);
  }

  return lines.flatMap((line, index) => {
    const [userName, email, userType, company, active] = HEADERS.map((_, i) => text(line[i]));
    if (![userName, email, userType, company, active].some(Boolean)) return []; // blank row

    const Row = index + 2; // row 1 is the header
    const type = ["Employee", "Manager"].find((t) => t.toLowerCase() === (userType || "Employee").toLowerCase());
    if (!type) throw new Error(`Row ${Row}: User type must be Employee or Manager.`);
    const flag = (active || "yes").toLowerCase();
    if (!["yes", "no", "true", "false"].includes(flag)) throw new Error(`Row ${Row}: Active must be Yes or No.`);

    return [{ Row, UserName: userName, Email: email, UserType: type, CompanyName: company, Active: flag === "yes" || flag === "true" }];
  });
}

export function ImportUsers({ onChanged, onNotice, onError }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const importFile = async (file: File) => {
    try {
      setBusy(true);
      const Rows = await readUsers(file);
      if (Rows.length === 0) return onError("The file has no users.");
      if (!window.confirm(`Import ${Rows.length} user(s)?`)) return;
      const res = await api.post("/settings/import", { Rows });
      onNotice(res.data?.Message ?? "Imported.");
      onChanged();
    } catch (err) {
      onError(`${apiError(err, "Failed to import.")} Nothing was imported.`);
    } finally {
      setBusy(false);
    }
  };

  const button = "flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-hover disabled:opacity-60";

  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <input
        ref={input}
        type="file"
        accept=".xlsx"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // the same file can be picked again after fixing it
          if (file) importFile(file);
        }}
      />
      <button type="button" onClick={() => input.current?.click()} disabled={busy} className={button}>
        <Upload className="h-4 w-4" /> {busy ? "Importing…" : "Import users"}
      </button>
      <a href="/user-import-template.xlsx" download className={button}>
        <Download className="h-4 w-4" /> Excel template
      </a>
    </div>
  );
}
