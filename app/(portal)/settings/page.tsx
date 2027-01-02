"use client";

import { useCallback, useEffect, useState } from "react";
import { useToastSync } from "@/components/toast";
import { PAGE, PAGE_HEADER, SCROLL_PAGE } from "@/lib/layout";
import { Save } from "lucide-react";
import { api, apiError } from "@/lib/api";
import { usePortalUser } from "@/components/portal-shell";
import { SetupRows, type Column } from "@/components/setup-rows";
import { ImportUsers } from "@/components/import-users";
import type { SetupData } from "@/types/ticketing";

type Form = Record<string, string | number | boolean>;

type Field = {
  key: string;
  label: string;
  type?: "text" | "number" | "bool" | "password" | "select" | "readonly";
  options?: string[];
  hint?: string;
};

const inputClass =
  "w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30 disabled:cursor-not-allowed disabled:bg-hover disabled:text-muted";
const labelClass = "text-xs font-medium uppercase tracking-wider text-muted";
const card = "rounded-xl border border-line bg-card p-4 shadow-card";

const USER_COLUMNS: Column[] = [
  { key: "UserName", label: "User name", type: "text" },
  { key: "Email", label: "Email", type: "email" },
  { key: "UserType", label: "User type", type: "select", options: ["Employee", "Manager"], width: "130px" },
  { key: "CompanyName", label: "Company", type: "text" },
  { key: "Active", label: "Active", type: "bool", width: "64px" },
];

const ADMIN_COLUMNS: Column[] = [
  { key: "UserName", label: "User name", type: "text" },
  { key: "Email", label: "Email", type: "email" },
  { key: "Active", label: "Active", type: "bool", width: "64px" },
];

// A voucher is good through its expiry date; the day after, it no longer counts
function voucherFlag(row: Record<string, string | number | boolean>) {
  const expiry = String(row.ExpiryDate ?? "");
  if (!expiry || expiry.startsWith("0001")) return null;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return expiry.slice(0, 10) < today ? "Expired" : null;
}

// Admins and users who are switched off cannot sign in
const inactiveFlag = (row: Record<string, string | number | boolean>) => (row.Active === false ? "Inactive" : null);

const VOUCHER_COLUMNS: Column[] = [
  { key: "VoucherNo", label: "Voucher no.", type: "text", width: "130px" },
  { key: "Description", label: "Description", type: "text" },
  { key: "Hours", label: "Hours", type: "number", width: "90px" },
  { key: "HoursUsed", label: "Used", type: "number", readOnly: true, width: "80px" },
  { key: "RemainingHours", label: "Remaining", type: "number", readOnly: true, width: "90px" },
  { key: "StartingDate", label: "Starting date", type: "date", width: "150px" },
  { key: "ExpiryDate", label: "Expiry date", type: "date", width: "150px" },
];

export default function TicketingSetupPage() {
  const user = usePortalUser();
  const isAdmin = user?.Role === "Admin";

  const [data, setData] = useState<SetupData | null>(null);
  const [form, setForm] = useState<Form>({});
  const [version, setVersion] = useState(0); // new value = the row tables start again from BC
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useToastSync({ error, notice });
  const [savingSection, setSavingSection] = useState<string | null>(null);
  const [creatingContainer, setCreatingContainer] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/settings");
      const d = res.data as SetupData;
      setData(d);
      setForm({
        Code: d.Code,
        Description: d.Description,
        TicketNoSeries: d.TicketNoSeries,
        DueDaysLow: d.DueDaysLow,
        DueDaysMedium: d.DueDaysMedium,
        DueDaysHigh: d.DueDaysHigh,
        DueDaysCritical: d.DueDaysCritical,
        ResolutionCooldownMinutes: d.ResolutionCooldownMinutes,
        BlobAccountName: d.BlobAccountName,
        BlobContainerName: d.BlobContainerName,
        BlobAccountKey: "",
        EnforceTicketBudget: d.EnforceTicketBudget,
        PortalBaseUrl: d.PortalBaseUrl,
        PortalLandingPage: d.PortalLandingPage,
        TokenUrl: d.TokenUrl,
        GrantType: d.GrantType,
        ClientId: d.ClientId,
        ClientSecret: "",
        PowerAutomateScope: d.PowerAutomateScope,
        EmailNotificationEndpoint: d.EmailNotificationEndpoint,
      });
      setVersion((v) => v + 1);
    } catch (err) {
      setError(apiError(err, "Failed to load the ticketing setup."));
    }
  }, []);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const set = (key: string, value: string | number | boolean) => setForm((f) => ({ ...f, [key]: value }));

  const saveSection = async (name: string, keys: string[]) => {
    try {
      setSavingSection(name);
      setError(null);
      setNotice(null);
      const payload: Form = {};
      keys.forEach((k) => (payload[k] = form[k]));
      await api.put("/settings", payload);
      setNotice("Saved.");
      await load();
    } catch (err) {
      setError(apiError(err, "Failed to save."));
    } finally {
      setSavingSection(null);
    }
  };

  // The budget switch saves on its own. It does not reload, so unsaved voucher edits stay as they are.
  const toggleEnforceBudget = async (on: boolean) => {
    const previous = Boolean(form.EnforceTicketBudget);
    set("EnforceTicketBudget", on);
    try {
      setError(null);
      setNotice(null);
      await api.put("/settings", { EnforceTicketBudget: on });
      setNotice(on ? "Ticket budget is enforced." : "Ticket budget is not enforced.");
    } catch (err) {
      set("EnforceTicketBudget", previous);
      setError(apiError(err, "Failed to save."));
    }
  };

  const createContainer = async () => {
    try {
      setCreatingContainer(true);
      setError(null);
      setNotice(null);
      // The container name is saved first so the one on screen is the one that is created
      await api.put("/settings", { BlobAccountName: form.BlobAccountName, BlobContainerName: form.BlobContainerName, BlobAccountKey: form.BlobAccountKey });
      const res = await api.post("/settings/action", { Action: "CreateContainer" });
      setNotice(res.data?.Message ?? "The container is ready.");
      await load();
    } catch (err) {
      setError(apiError(err, "Failed to create the container."));
    } finally {
      setCreatingContainer(false);
    }
  };

  if (user && !isAdmin) {
    return (
      <div className={SCROLL_PAGE}>
        <div className={PAGE}>
          <h1 className="page-title">Ticketing setup</h1>
          <p className="text-sm text-muted">Only admins can open the ticketing setup.</p>
        </div>
      </div>
    );
  }

  const renderFields = (fields: Field[]) => (
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map((f) => (
        <label key={f.key} className={`block space-y-1 ${f.type === "bool" ? "flex items-center gap-2 space-y-0 sm:col-span-2" : ""}`}>
          {f.type === "bool" ? (
            <>
              <input type="checkbox" checked={Boolean(form[f.key])} onChange={(e) => set(f.key, e.target.checked)} />
              <span className="text-sm">{f.label}</span>
            </>
          ) : (
            <>
              <span className={labelClass}>{f.label}</span>
              {f.type === "select" ? (
                <select value={String(form[f.key] ?? "")} onChange={(e) => set(f.key, e.target.value)} className={inputClass}>
                  <option value="" />
                  {(f.options ?? []).map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : (
                <input
                  type={f.type === "number" ? "number" : f.type === "password" ? "password" : "text"}
                  min={f.type === "number" ? 0 : undefined}
                  step={f.type === "number" ? "any" : undefined}
                  autoComplete={f.type === "password" ? "new-password" : undefined}
                  value={String(form[f.key] ?? "")}
                  disabled={f.type === "readonly"}
                  placeholder={f.type === "password" ? "Leave blank to keep the saved value" : undefined}
                  onChange={(e) => set(f.key, f.type === "number" ? Number(e.target.value) : e.target.value)}
                  className={inputClass}
                />
              )}
              {f.hint && <span className="block text-xs text-muted">{f.hint}</span>}
            </>
          )}
        </label>
      ))}
    </div>
  );

  const section = (id: string, title: string, fields: Field[], extra?: React.ReactNode, hideSave?: boolean) => (
    <section className={card}>
      <h2 className="mb-3 font-semibold">{title}</h2>
      {renderFields(fields)}
      {extra}
      {!hideSave && (
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => saveSection(id, fields.filter((f) => f.type !== "readonly").map((f) => f.key))}
            disabled={savingSection === id}
            className="flex items-center gap-1.5 rounded-lg bg-btn px-3 py-1.5 text-sm font-semibold text-btn-fg hover:opacity-90 disabled:opacity-60"
          >
            <Save className="h-4 w-4" /> Save
          </button>
        </div>
      )}
    </section>
  );

  const rowProps = {
    onChanged: load,
    onNotice: (m: string) => {
      setError(null);
      setNotice(m);
    },
    onError: (m: string) => {
      setNotice(null);
      setError(m);
    },
  };

  return (
    <div className={SCROLL_PAGE}>
    <div className={PAGE}>
      <div className={PAGE_HEADER}>
        <div>
          <h1 className="page-title">Ticketing setup</h1>
          <p className="text-sm text-muted">Settings for the ticketing system, admins only</p>
        </div>
      </div>


      {!data ? (
        !error && <p className="text-sm text-muted">Loading...</p>
      ) : (
        <>
          {section("general", "General", [
            { key: "Code", label: "Code", type: "readonly" },
            { key: "Description", label: "Description" },
            { key: "TicketNoSeries", label: "Ticket No.", type: "select", options: data.NoSeriesOptions, hint: "The number series new tickets take their number from." },
          ])}

          {section("sla", "Due dates (SLA)", [
            { key: "DueDaysLow", label: "Due days (Low)", type: "number", hint: "Days a low priority ticket has before it is overdue." },
            { key: "DueDaysMedium", label: "Due days (Medium)", type: "number" },
            { key: "DueDaysHigh", label: "Due days (High)", type: "number" },
            { key: "DueDaysCritical", label: "Due days (Critical)", type: "number" },
            { key: "ResolutionCooldownMinutes", label: "Resolution confirmation cooldown (minutes)", type: "number", hint: "How long the requester has to answer \"Is this ticket resolved?\" before it is marked as resolved automatically." },
          ])}

          <section className={card}>
            <h2 className="mb-3 font-semibold">Admins ({data.Admins.length})</h2>
            <SetupRows
              key={`admins-${version}`}
              kind="Admin"
              columns={ADMIN_COLUMNS}
              rows={data.Admins}
              keyField="UserName"
              emptyRow={{ UserName: "", Email: "", Active: true }}
              addLabel="Add admin"
              flag={inactiveFlag}
              canShareLink
              {...rowProps}
            />
          </section>

          <section className={card}>
            <h2 className="mb-3 font-semibold">Users ({data.Users.length})</h2>
            <SetupRows
              key={`users-${version}`}
              kind="User"
              columns={USER_COLUMNS}
              rows={data.Users}
              keyField="UserName"
              emptyRow={{ UserName: "", Email: "", UserType: "Employee", CompanyName: "", Active: true }}
              addLabel="Add user"
              searchable
              flag={inactiveFlag}
              canShareLink
              {...rowProps}
            />
            <ImportUsers {...rowProps} />
            <p className="mt-2 text-xs text-muted">
              An employee sees the tickets they created or are assigned to. A manager also sees the tickets of the users of their company. A user with a blank company sees all tickets.
            </p>
          </section>

          {section(
            "budget",
            "Ticket budget",
            [],
            <>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={Boolean(form.EnforceTicketBudget)} onChange={(e) => toggleEnforceBudget(e.target.checked)} />
                Enforce ticket budget (no new tickets when no hours are left)
              </label>
              <p className="mt-3 text-sm">
                Available hours:{" "}
                <span className={`font-semibold ${data.AvailableHours > 0 ? "text-emerald-600" : "text-red-600"}`}>{data.AvailableHours}</span>
              </p>
              <h3 className="mb-2 mt-4 text-sm font-semibold">Budget vouchers</h3>
              <SetupRows
                key={`vouchers-${version}`}
                kind="Voucher"
                columns={VOUCHER_COLUMNS}
                rows={data.Vouchers as unknown as Record<string, string | number | boolean>[]}
                keyField="EntryNo"
                emptyRow={{ EntryNo: 0, VoucherNo: "", Description: "", Hours: 0, HoursUsed: 0, RemainingHours: 0, StartingDate: "", ExpiryDate: "" }}
                addLabel="Add voucher"
                flag={voucherFlag}
                {...rowProps}
              />
              <p className="mt-2 text-xs text-muted">
                Hours rendered on billable tickets are taken from the vouchers that were valid the day the ticket was resolved, the ones that expire first first.
              </p>
            </>,
            true,
          )}

          {section(
            "portal",
            "Portal",
            [
              { key: "PortalBaseUrl", label: "Base URL" },
              { key: "PortalLandingPage", label: "Landing page" },
            ],
            <p className="mt-3 break-all text-sm">
              <span className={labelClass}>Portal link </span>
              {data.PortalLink || <span className="text-muted">Save the base URL to see the link.</span>}
            </p>,
          )}

          {section(
            "blob",
            "Azure Blob Storage",
            [
              { key: "BlobAccountName", label: "Storage account name", hint: "Leave it blank to keep attachments in Business Central." },
              { key: "BlobContainerName", label: "Storage container name" },
              {
                key: "BlobAccountKey",
                label: data.HasBlobAccountKey ? "Storage account key (saved, encrypted)" : "Storage account key",
                type: "password",
              },
            ],
            <div className="mt-3">
              <button
                type="button"
                onClick={createContainer}
                disabled={creatingContainer}
                className="rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-hover disabled:opacity-60"
              >
                {creatingContainer ? "Creating..." : "Create container"}
              </button>
              <span className="ml-2 text-xs text-muted">Saves these three fields and creates the container if it does not exist.</span>
            </div>,
          )}
          
          {section("integration", "Integration & automation", [
            { key: "TokenUrl", label: "Token URL", hint: "The OAuth token URL used to get an access token for the email flow." },
            { key: "GrantType", label: "Grant type", hint: "Leave blank to use client_credentials." },
            { key: "ClientId", label: "Client ID" },
            {
              key: "ClientSecret",
              label: data.HasClientSecret ? "Client secret (saved, encrypted)" : "Client secret",
              type: "password",
            },
            { key: "PowerAutomateScope", label: "Power Automate scope" },
            { key: "EmailNotificationEndpoint", label: "Email notification endpoint", hint: "The Power Automate HTTP endpoint that sends the emails." },
          ])}
        </>
      )}
    </div>
    </div>
  );
}
