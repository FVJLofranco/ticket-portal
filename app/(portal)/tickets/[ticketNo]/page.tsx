"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToastSync } from "@/components/toast";
import { PAGE } from "@/lib/layout";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Download, Paperclip, Reply, Save, Send, Trash2, X } from "lucide-react";
import { api, apiError } from "@/lib/api";
import { downloadBase64, fileToBase64, formatDateTime, MAX_ATTACHMENT_BYTES } from "@/lib/files";
import { AssigneePicker } from "@/components/assignee-picker";
import { StatusBadge } from "@/components/badges";
import { usePortalUser } from "@/components/portal-shell";
import { usePolling } from "@/lib/use-polling";
import { useNotifications } from "@/components/notifications";
import type { Agent, Ticket, TicketAttachment, TicketComment, TicketOptions } from "@/types/ticketing";

const EMPTY: Ticket = {
  TicketNo: "",
  Title: "",
  Description: "",
  TicketStatus: "New",
  Priority: "Medium",
  Category: "",
  Billable: false,
  CreatedBy: "",
  CreatedByCompany: "",
  AssignedTo: "",
  Assignees: [],
  DueDate: "",
  IsOverdue: false,
  AttachmentCount: 0,
};

const inputClass =
  "w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30 disabled:cursor-not-allowed disabled:bg-hover disabled:text-muted";

export default function TicketPage() {
  const params = useParams<{ ticketNo: string }>();
  const router = useRouter();
  const user = usePortalUser();
  const ticketNo = decodeURIComponent(params.ticketNo);
  const isNew = ticketNo === "new";
  const listUrl = "/tickets";
  const isAdmin = user?.Role === "Admin";

  const [ticket, setTicket] = useState<Ticket>(EMPTY);
  const [options, setOptions] = useState<TicketOptions>({ TicketStatuses: [], Priorities: [], Categories: [] });
  const [canEditStatus, setCanEditStatus] = useState(false);
  const [canAssign, setCanAssign] = useState(false);
  const [canEditBillable, setCanEditBillable] = useState(false);
  const [canEditHours, setCanEditHours] = useState(false);
  const [canRequestResolution, setCanRequestResolution] = useState(false);
  const [canAnswerResolution, setCanAnswerResolution] = useState(false);
  const [canSetCompany, setCanSetCompany] = useState(false);
  const [companies, setCompanies] = useState<string[]>([]);
  const [hoursText, setHoursText] = useState("");
  const [agents, setAgents] = useState<Agent[]>([]);
  const [assigning, setAssigning] = useState(false);
  const [attachments, setAttachments] = useState<TicketAttachment[]>([]);
  const [comments, setComments] = useState<TicketComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingField, setSavingField] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useToastSync({ error, notice });

  const loadAttachments = useCallback(async (no: string) => {
    const res = await api.post("/get-ticket-attachments", { TicketNo: no });
    setAttachments(res.data?.Attachments ?? []);
  }, []);

  const loadComments = useCallback(async (no: string) => {
    const res = await api.post("/get-comments", { TicketNo: no });
    setComments(Array.isArray(res.data) ? res.data : []);
  }, []);

  // What the form looked like when it was last loaded or saved, to tell whether someone is mid-edit
  const [baseline, setBaseline] = useState<{ Title: string; Description: string } | null>(null);
  const baselineRef = useRef<{ Title: string; Description: string } | null>(null);
  const ticketRef = useRef<Ticket>(EMPTY);
  const versionRef = useRef<string | null>(null);
  useEffect(() => {
    ticketRef.current = ticket;
    baselineRef.current = baseline;
  });

  const applyTicket = (
    data: { Ticket: Ticket; CanEditStatus?: boolean; CanAssign?: boolean; CanEditBillable?: boolean; CanEditHours?: boolean; CanRequestResolution?: boolean; CanAnswerResolution?: boolean; CanClaim?: boolean; IsAssignedToMe?: boolean; CanSetCompany?: boolean },
    keepEdits = false,
  ) => {
    if (keepEdits) {
      // A live refresh must not wipe the title or description someone is typing
      setTicket((prev) => ({ ...data.Ticket, Title: prev.Title, Description: prev.Description }));
    } else {
      setTicket(data.Ticket);
      setBaseline({ Title: data.Ticket.Title, Description: data.Ticket.Description });
    }
    setCanEditStatus(Boolean(data.CanEditStatus));
    setCanAssign(Boolean(data.CanAssign));
    setCanEditBillable(Boolean(data.CanEditBillable));
    setCanEditHours(Boolean(data.CanEditHours));
    setCanRequestResolution(Boolean(data.CanRequestResolution));
    setCanSetCompany(Boolean(data.CanSetCompany));
    setCanAnswerResolution(Boolean(data.CanAnswerResolution));
    setHoursText(data.Ticket.HoursRendered ? String(data.Ticket.HoursRendered) : "");
  };

  // Live updates: ask BC for the ticket's version every few seconds and reload only when it changed
  const refresh = async () => {
    const res = await api.post("/get-ticket", { TicketNo: ticketNo });
    const base = baselineRef.current;
    const now = ticketRef.current;
    const editing = !!base && (base.Title !== now.Title || base.Description !== now.Description);
    applyTicket(res.data, editing);
    await Promise.all([loadAttachments(ticketNo), loadComments(ticketNo)]);
  };

  // While this ticket is open in a visible tab, its chat counts as read: new messages never pile up
  // as notifications, and the bell count drops right away
  const { refresh: refreshNotifications } = useNotifications();
  useEffect(() => {
    if (isNew || loading || !ticket.TicketNo) return;
    const markRead = () => {
      if (document.visibilityState !== "visible") return;
      api.post("/mark-ticket-read", { TicketNo: ticket.TicketNo }).then(refreshNotifications).catch(() => {});
    };
    markRead();
    document.addEventListener("visibilitychange", markRead);
    return () => document.removeEventListener("visibilitychange", markRead);
  }, [isNew, loading, ticket.TicketNo, comments.length, refreshNotifications]);

  usePolling(
    async () => {
      const res = await api.post("/get-ticket-version", { TicketNo: ticketNo });
      const version: string | null = res.data?.Version ?? null;
      if (version === versionRef.current) return;
      versionRef.current = version;
      await refresh();
    },
    4000,
    !isNew && !loading && Boolean(ticket.TicketNo),
  );

  const assign = async (names: string[]) => {
    const to = names.join(",");
    try {
      setAssigning(true);
      setError(null);
      setNotice(null);
      await api.post("/assign-ticket", { TicketNo: ticket.TicketNo, AssignTo: to });
      // Picking a ticket up can also move it from New to Open, so load it again
      const res = await api.post("/get-ticket", { TicketNo: ticket.TicketNo });
      applyTicket(res.data);
      setNotice(names.length ? `Assigned to ${names.join(", ")}.` : "Ticket unassigned.");
    } catch (err) {
      setError(apiError(err, "Failed to assign the ticket."));
    } finally {
      setAssigning(false);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const opts = await api.post("/get-ticket-options");
        setOptions(opts.data);
        if (isNew) {
          setTicket((t) => ({ ...t, Category: opts.data.Categories?.[0] ?? "" }));
          setCanEditStatus(false);
          return;
        }
        const version = await api.post("/get-ticket-version", { TicketNo: ticketNo });
        versionRef.current = version.data?.Version ?? null;
        const res = await api.post("/get-ticket", { TicketNo: ticketNo });
        applyTicket(res.data);
        if (res.data.CanAssign) {
          const list = await api.post("/get-agents");
          setAgents(list.data?.Agents ?? []);
        }
        await Promise.all([loadAttachments(ticketNo), loadComments(ticketNo)]);
      } catch (err) {
        setError(apiError(err, "Failed to load the ticket."));
      } finally {
        setLoading(false);
      }
    })();
  }, [isNew, ticketNo, loadAttachments, loadComments]);

  const set = (field: keyof Ticket, value: string) => setTicket((t) => ({ ...t, [field]: value }));

  // The companies an admin can choose from are those of the ticketing users
  useEffect(() => {
    if (!isAdmin) return;
    api
      .get("/settings")
      .then((res) => {
        const names: string[] = (res.data?.Users ?? []).map((u: { CompanyName?: string }) => u.CompanyName ?? "").filter(Boolean);
        setCompanies([...new Set(names)].sort((a, b) => a.localeCompare(b)));
      })
      .catch((err) => setError(apiError(err, "Failed to load the companies.")));
  }, [isAdmin]);

  // Saves as soon as it is picked; a new ticket sends it right after it is created
  const saveCompany = async (value: string) => {
    const previous = ticket.CreatedByCompany;
    set("CreatedByCompany", value);
    if (isNew) return;
    try {
      setSavingField("Company");
      setError(null);
      setNotice(null);
      await api.post("/set-ticket-company", { TicketNo: ticket.TicketNo, Company: value });
      const fresh = await api.post("/get-ticket", { TicketNo: ticket.TicketNo });
      applyTicket(fresh.data, true);
      setNotice("Saved.");
    } catch (err) {
      set("CreatedByCompany", previous);
      setError(apiError(err, "Failed to set the company."));
    } finally {
      setSavingField(null);
    }
  };

  // Status, priority and category save as soon as they are picked (a new ticket waits for "Create ticket")
  const saveField = async (field: "TicketStatus" | "Priority" | "Category", value: string) => {
    const previous = ticket[field];
    set(field, value);
    if (isNew) return;
    try {
      setSavingField(field);
      setError(null);
      setNotice(null);
      // Blank values are left unchanged by BC, so only the picked field is sent
      await api.post("/upsert-ticket", {
        TicketNo: ticket.TicketNo,
        Status: field === "TicketStatus" ? value : "",
        Priority: field === "Priority" ? value : "",
        Category: field === "Category" ? value : "",
      });
      const fresh = await api.post("/get-ticket", { TicketNo: ticket.TicketNo });
      const base = baseline;
      applyTicket(fresh.data, !!base && (base.Title !== ticket.Title || base.Description !== ticket.Description));
      setNotice("Saved.");
    } catch (err) {
      set(field, previous);
      setError(apiError(err, "Failed to save the change."));
    } finally {
      setSavingField(null);
    }
  };

  const saveBillable = async (value: boolean) => {
    const previous = ticket.Billable ?? false;
    setTicket((t) => ({ ...t, Billable: value }));
    if (isNew) return;
    try {
      setSavingField("Billable");
      setError(null);
      setNotice(null);
      await api.post("/upsert-ticket", { TicketNo: ticket.TicketNo, Billable: value });
      const fresh = await api.post("/get-ticket", { TicketNo: ticket.TicketNo });
      const base = baseline;
      applyTicket(fresh.data, !!base && (base.Title !== ticket.Title || base.Description !== ticket.Description));
      setNotice("Saved.");
    } catch (err) {
      setTicket((t) => ({ ...t, Billable: previous }));
      setError(apiError(err, "Failed to save the change."));
    } finally {
      setSavingField(null);
    }
  };

  const saveHours = async () => {
    const value = hoursText.trim();
    if (value === "" || Number(value) === (ticket.HoursRendered ?? 0)) return;
    try {
      setSavingField("Hours");
      setError(null);
      setNotice(null);
      await api.post("/upsert-ticket", { TicketNo: ticket.TicketNo, HoursRendered: value });
      const fresh = await api.post("/get-ticket", { TicketNo: ticket.TicketNo });
      applyTicket(fresh.data, !!baseline && (baseline.Title !== ticket.Title || baseline.Description !== ticket.Description));
      setNotice("Hours saved.");
    } catch (err) {
      setHoursText(ticket.HoursRendered ? String(ticket.HoursRendered) : "");
      setError(apiError(err, "Failed to save the hours."));
    } finally {
      setSavingField(null);
    }
  };

  const textDirty = !!baseline && (baseline.Title !== ticket.Title || baseline.Description !== ticket.Description);

  // Title and description save when the field loses focus (only if something changed)
  const saveText = async () => {
    if (isNew || !canEdit || !textDirty || savingField) return;
    if (!ticket.Title.trim()) {
      setError("Title is required.");
      return;
    }
    try {
      setSavingField("Text");
      setError(null);
      setNotice(null);
      await api.post("/upsert-ticket", {
        TicketNo: ticket.TicketNo,
        Title: ticket.Title,
        Description: ticket.Description,
      });
      const fresh = await api.post("/get-ticket", { TicketNo: ticket.TicketNo });
      applyTicket(fresh.data);
      setNotice("Saved.");
    } catch (err) {
      setError(apiError(err, "Failed to save the change."));
    } finally {
      setSavingField(null);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket.Title.trim()) return setError("Title is required.");
    try {
      setSaving(true);
      setError(null);
      setNotice(null);
      const res = await api.post("/upsert-ticket", {
        TicketNo: isNew ? "" : ticket.TicketNo,
        Title: ticket.Title,
        Description: ticket.Description,
        Status: canEditStatus ? ticket.TicketStatus : "",
        Priority: ticket.Priority,
        Category: ticket.Category,
        // Only admins send it; BC refuses anyone else
        Billable: isAdmin ? ticket.Billable : undefined,
      });
      if (isNew) {
        if (isAdmin && ticket.CreatedByCompany) {
          // The ticket exists by now, so a failure here must not lead to creating it twice
          await api
            .post("/set-ticket-company", { TicketNo: res.data.TicketNo, Company: ticket.CreatedByCompany })
            .catch((err) => setError(apiError(err, "The ticket was created, but the company was not saved.")));
        }
        router.replace(`${listUrl}/${encodeURIComponent(res.data.TicketNo)}`);
      } else {
        setNotice("Ticket saved.");
        const fresh = await api.post("/get-ticket", { TicketNo: ticket.TicketNo });
        applyTicket(fresh.data);
      }
    } catch (err) {
      setError(apiError(err, "Failed to save the ticket."));
    } finally {
      setSaving(false);
    }
  };

  // The chat asks the requester whether the ticket is resolved; the answer (or the cooldown) decides
  const resolutionCall = async (path: "/request-resolution" | "/answer-resolution", body: object, fallback: string) => {
    try {
      setError(null);
      setNotice(null);
      const res = await api.post(path, { TicketNo: ticket.TicketNo, ...body });
      setNotice(res.data?.Message ?? "Done.");
      const fresh = await api.post("/get-ticket", { TicketNo: ticket.TicketNo });
      applyTicket(fresh.data, !!baseline && (baseline.Title !== ticket.Title || baseline.Description !== ticket.Description));
      await loadComments(ticket.TicketNo);
    } catch (err) {
      setError(apiError(err, fallback));
    }
  };
  const requestResolution = () => resolutionCall("/request-resolution", {}, "Failed to ask for the confirmation.");
  const answerResolution = (accept: boolean) => resolutionCall("/answer-resolution", { Accept: accept }, "Failed to send the answer.");

  const remove = async () => {
    if (!window.confirm(`Delete ticket ${ticket.TicketNo}? This cannot be undone.`)) return;
    try {
      await api.post("/delete-ticket", { TicketNo: ticket.TicketNo });
      router.replace(listUrl);
    } catch (err) {
      setError(apiError(err, "Failed to delete the ticket."));
    }
  };

  // ── Attachments ───────────────────────────────────────────────────────────
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_ATTACHMENT_BYTES) return setError(`${file.name} is larger than 2 MB.`);
    try {
      setUploading(true);
      setError(null);
      await api.post("/upload-ticket-attachment", {
        TicketNo: ticket.TicketNo,
        FileName: file.name,
        Base64Content: await fileToBase64(file),
      });
      await loadAttachments(ticket.TicketNo);
    } catch (err) {
      setError(apiError(err, "Failed to upload the file."));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const removeAttachment = async (a: TicketAttachment) => {
    if (!window.confirm(`Delete ${a.FileName}? This cannot be undone.`)) return;
    try {
      setError(null);
      setNotice(null);
      await api.post("/delete-ticket-attachment", { TicketNo: ticket.TicketNo, AttachmentId: a.Id });
      setNotice("Attachment deleted.");
      await Promise.all([loadAttachments(ticket.TicketNo), loadComments(ticket.TicketNo)]);
    } catch (err) {
      setError(apiError(err, "Failed to delete the attachment."));
    }
  };

  const download = async (id: number) => {
    try {
      const res = await api.post("/get-ticket-attachment", { TicketNo: ticket.TicketNo, AttachmentId: id });
      downloadBase64(res.data.FileName, res.data.ContentType, res.data.Base64Content);
    } catch (err) {
      setError(apiError(err, "Failed to download the file."));
    }
  };

  if (loading) return <p className="p-8 text-center text-muted">Loading ticket…</p>;
  if (!isNew && !ticket.TicketNo) {
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-300">{error ?? "Ticket not found."}</p>
        <Link href={listUrl} className="mt-4 inline-block text-sm text-accent hover:underline">Back to tickets</Link>
      </div>
    );
  }

  const describe = (name: string) => options.CategoryDetails?.find((c) => c.Name === name)?.Description ?? "";

  const readOnlyStatus = !canEditStatus;
  const isStaff = user?.Role === "Admin";
  // A requester can only fill in the ticket once; after that they chat
  const canEdit = isNew || isStaff;
  // Someone who neither created the ticket nor is assigned to it gets a heads-up before chatting
  const me = user?.UserName ?? "";
  const outsiderNote =
    !isNew && me && ticket.CreatedBy !== me && !(ticket.Assignees ?? []).some((a) => a.UserName === me)
      ? `This ticket was created by ${ticket.CreatedBy || "another user"} and ${
          ticket.AssignedTo ? `is assigned to ${ticket.AssignedTo}` : "is not assigned to anyone yet"
        }. You are neither of them, and your messages will be visible to everyone on the ticket. Do you still want to chat?`
      : null;

  const label = "text-xs font-medium uppercase tracking-wider text-muted";

  return (
    // Two columns: the conversation on the left, the ticket details on the right.
    // On wide screens the page itself never scrolls; only the chat list does.
    <div className={`${PAGE} flex-1 lg:min-h-0`}>
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <Link href={listUrl} className="flex items-center gap-1 text-sm text-muted hover:text-fg">
          <ArrowLeft className="h-4 w-4" /> Tickets
        </Link>
        <h1 className="text-lg font-semibold">{isNew ? "New ticket" : ticket.TicketNo}</h1>
        {!isNew && <StatusBadge value={ticket.TicketStatus} />}
        {!isNew && isStaff && ticket.CreatedBy && (
          <span className="text-xs text-muted">by {ticket.CreatedBy}{ticket.CreatedByCompany ? ` (${ticket.CreatedByCompany})` : ""}</span>
        )}
        {!isNew && isAdmin && (
          <button onClick={remove} className="ml-auto flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-sm text-red-600 hover:bg-red-500/10">
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        )}
      </div>


      {/* Fields on both sides belong to this one form through their form attribute */}
      <form id="ticket-form" onSubmit={save} />

      <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,28rem)]">
        {/* ── Left: the ticket itself ──────────────────────────────────────── */}
        <div className="flex min-w-0 flex-col gap-4 lg:min-h-0 lg:overflow-y-auto">
          <section className="space-y-3 rounded-xl border border-line bg-card p-4 shadow-card">
            <label className="block space-y-1">
              <span className={label}>Title</span>
              <input form="ticket-form" disabled={!canEdit} onBlur={saveText} value={ticket.Title} maxLength={100} onChange={(e) => set("Title", e.target.value)} className={inputClass} />
            </label>
            <label className="block space-y-1">
              <span className={label}>Description</span>
              <textarea form="ticket-form" disabled={!canEdit} onBlur={saveText} value={ticket.Description} maxLength={2048} rows={4} onChange={(e) => set("Description", e.target.value)} className={`${inputClass} max-h-48 resize-y`} />
            </label>
          </section>

          <section className="rounded-xl border border-line bg-card p-4 text-sm shadow-card">
            <h2 className="mb-3 font-semibold">Details</h2>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block space-y-1">
                <span className={label}>Status</span>
                <select value={ticket.TicketStatus} disabled={readOnlyStatus || savingField === "TicketStatus"} onChange={(e) => saveField("TicketStatus", e.target.value)} className={inputClass}>
                  {(options.TicketStatuses.includes(ticket.TicketStatus) ? options.TicketStatuses : [ticket.TicketStatus, ...options.TicketStatuses]).map((o) => <option key={o}>{o}</option>)}
                </select>
              </label>
              <label className="block space-y-1">
                <span className={label}>Priority</span>
                <select disabled={!canEdit || savingField === "Priority"} value={ticket.Priority} onChange={(e) => saveField("Priority", e.target.value)} className={inputClass}>
                  {options.Priorities.map((o) => <option key={o}>{o}</option>)}
                </select>
              </label>
              <label className="block space-y-1">
                <span className={label}>Classification</span>
                <select disabled={!canEdit || savingField === "Category"} value={ticket.Category} onChange={(e) => saveField("Category", e.target.value)} className={inputClass}>
                  {options.Categories.map((o) => <option key={o} title={describe(o)}>{o}</option>)}
                </select>
                {describe(ticket.Category) && <p className="text-xs text-muted">{describe(ticket.Category)}</p>}
              </label>
            </div>

            {isAdmin && (isNew || canSetCompany) && (
              <label className="mt-3 block max-w-xs space-y-1">
                <span className={label}>Company</span>
                <select value={ticket.CreatedByCompany ?? ""} disabled={savingField === "Company"} onChange={(e) => saveCompany(e.target.value)} className={inputClass}>
                  <option value="">No company</option>
                  {[...new Set([...companies, ticket.CreatedByCompany].filter(Boolean))].map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
            )}

            {/* Users see this only once an admin has marked the ticket billable */}
            {(isAdmin || ticket.Billable) && (
              <div className="mt-3 flex items-center gap-2">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(ticket.Billable)}
                    disabled={!(isAdmin && (isNew || canEditBillable)) || savingField === "Billable"}
                    onChange={(e) => saveBillable(e.target.checked)}
                  />
                  <span className={label}>Billable</span>
                </label>
              </div>
            )}

            {!isNew && isAdmin && (
              <label className="mt-3 block max-w-xs space-y-1">
                <span className={label}>Hours rendered</span>
                <input
                  type="number"
                  min="0"
                  step="0.25"
                  value={hoursText}
                  disabled={!canEditHours || savingField === "Hours"}
                  onChange={(e) => setHoursText(e.target.value)}
                  onBlur={saveHours}
                  placeholder={canEditHours ? "Hours spent on this ticket" : ticket.Billable ? "Available once the ticket is resolved" : "Only billable tickets use the budget"}
                  className={inputClass}
                />
                <p className="text-xs text-muted">Only billable tickets use the ticket budget.</p>
              </label>
            )}

            {isNew ? (
              <button type="submit" form="ticket-form" disabled={saving} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-btn px-4 py-2 text-sm font-semibold text-btn-fg hover:opacity-90 disabled:opacity-60 sm:w-auto">
                <Save className="h-4 w-4" /> {saving ? "Saving…" : "Create ticket"}
              </button>
            ) : canEdit ? (
              <p className="mt-2 text-xs text-muted">Changes are saved automatically.</p>
            ) : (
              <p className="mt-3 text-xs text-muted">The ticket can no longer be edited. Use the chat to add more information.</p>
            )}

            {!isNew && (
              <dl className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
                <div>
                  <dt className={label}>Assigned to</dt>
                  <dd className="mt-1">
                    {canAssign ? (
                      <AssigneePicker
                        people={agents}
                        selected={(ticket.Assignees ?? []).map((a) => a.UserName)}
                        disabled={assigning}
                        onSave={assign}
                      />
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {(ticket.Assignees ?? []).length === 0 ? (
                          <span className="font-semibold text-red-600">{isStaff ? "UNASSIGNED" : "Not assigned yet"}</span>
                        ) : (
                          (ticket.Assignees ?? []).map((a) => (
                            <span key={a.UserName} className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium">
                              {a.UserName}
                            </span>
                          ))
                        )}
                      </div>
                    )}
                  </dd>
                </div>
              </dl>
            )}
          </section>

          {!isNew && (
            <section className="rounded-xl border border-line bg-card p-4 shadow-card">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold"><Paperclip className="h-4 w-4" /> Attachments ({attachments.length})</h2>
                <input ref={fileInput} type="file" hidden onChange={(e) => upload(e.target.files?.[0])} />
                <button type="button" onClick={() => fileInput.current?.click()} disabled={uploading} className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium hover:bg-hover disabled:opacity-60">
                  {uploading ? "Uploading…" : "Add file"}
                </button>
              </div>
              {attachments.length === 0 ? (
                <p className="text-xs text-muted">No files yet. Max 2 MB each.</p>
              ) : (
                <ul className="grid gap-1 sm:grid-cols-2">
                  {attachments.map((a) => (
                    <li key={a.Id} className="flex items-center gap-1">
                      <button type="button" onClick={() => download(a.Id)} title="Download" className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-fg hover:bg-hover">
                        <Download className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{a.FileName}</span>
                      </button>
                      {isStaff && (
                        <button type="button" onClick={() => removeAttachment(a)} title="Delete file" aria-label={`Delete ${a.FileName}`} className="shrink-0 rounded-md p-1.5 text-muted hover:bg-red-500/10 hover:text-red-500">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        {/* ── Right: the conversation, full height ────────────────────────── */}
        <aside className="flex min-w-0 flex-col lg:min-h-0">
          {isNew ? (
            <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">
              Create the ticket first, then you can chat and add attachments.
            </p>
          ) : (
            <Comments
              ticketNo={ticket.TicketNo}
              outsiderNote={outsiderNote}
              comments={comments}
              reload={() => Promise.all([loadComments(ticket.TicketNo), loadAttachments(ticket.TicketNo)]).then(() => undefined)}
              onError={setError}
              canRequestResolution={canRequestResolution}
              canAnswerResolution={canAnswerResolution}
              resolutionDueAt={ticket.ResolutionDueAt}
              onRequestResolution={requestResolution}
              onAnswerResolution={answerResolution}
            />
          )}
        </aside>
      </div>
    </div>
  );
}

// ─── Chat ───────────────────────────────────────────────────────────────────
const IMAGE_EXT = /\.(png|jpe?g|gif|webp)$/i;
const isImageFile = (name: string, type?: string) => IMAGE_EXT.test(name) || Boolean(type?.startsWith("image/") && type !== "image/svg+xml");

// Image attachments load once and are kept for the rest of the visit
const imageCache = new Map<string, string>();

function ChatImage({
  ticketNo,
  id,
  name,
  onOpen,
  onError,
}: {
  ticketNo: string;
  id: number;
  name: string;
  onOpen: (src: string, name: string, id: number) => void;
  onError: (message: string | null) => void;
}) {
  const key = `${ticketNo}:${id}`;
  const [src, setSrc] = useState<string | null>(imageCache.get(key) ?? null);

  useEffect(() => {
    if (imageCache.has(key)) return;
    let cancelled = false;
    api
      .post("/get-ticket-attachment", { TicketNo: ticketNo, AttachmentId: id })
      .then((res) => {
        const url = `data:${res.data.ContentType || "image/png"};base64,${res.data.Base64Content}`;
        imageCache.set(key, url);
        if (!cancelled) setSrc(url);
      })
      .catch((err) => !cancelled && onError(apiError(err, "Failed to load the image.")));
    return () => {
      cancelled = true;
    };
  }, [key, ticketNo, id, onError]);

  if (!src) return <div className="mt-2 h-24 w-40 animate-pulse rounded-lg bg-hover" aria-label="Loading image" />;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={name}
      onClick={() => onOpen(src, name, id)}
      className="mt-2 max-h-56 max-w-full cursor-zoom-in rounded-lg border border-line object-contain"
    />
  );
}

const AVATAR_COLORS = ["#e0b95f", "#6ea8fe", "#75b798", "#ea868f", "#a98eda", "#f0a56b", "#5fc9d6"];

// Round initial badge; the colour is derived from the name so a person keeps theirs
function Avatar({ name }: { name: string }) {
  const label = (name || "?").trim();
  const initial = label.charAt(0).toUpperCase();
  let hash = 0;
  for (const ch of label.toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <div
      title={label}
      style={{ backgroundColor: AVATAR_COLORS[hash % AVATAR_COLORS.length] }}
      className="flex h-9 w-9 shrink-0 select-none items-center justify-center rounded-full text-sm font-bold text-slate-900"
    >
      {initial}
    </div>
  );
}

function Comments({
  ticketNo,
  outsiderNote,
  comments,
  reload,
  onError,
  canRequestResolution,
  canAnswerResolution,
  resolutionDueAt,
  onRequestResolution,
  onAnswerResolution,
}: {
  ticketNo: string;
  outsiderNote: string | null;
  comments: TicketComment[];
  reload: () => Promise<void>;
  onError: (message: string | null) => void;
  canRequestResolution: boolean;
  canAnswerResolution: boolean;
  resolutionDueAt?: string;
  onRequestResolution: () => void;
  onAnswerResolution: (accept: boolean) => void;
}) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [replyTo, setReplyTo] = useState<TicketComment | null>(null);
  const [sending, setSending] = useState(false);
  // Asked once per visit: after they confirm, further messages go straight through
  const [askConfirm, setAskConfirm] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; name: string; id: number } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const portalUser = usePortalUser();
  const me = portalUser?.UserName ?? "";
  const isAdminUser = portalUser?.Role === "Admin";
  const [busyEntry, setBusyEntry] = useState<number | null>(null);
  const nearBottom = useRef(true);
  const [newBelow, setNewBelow] = useState(false);

  // Thumbnail of an image that is about to be sent
  const preview = useMemo(() => (file && isImageFile(file.name, file.type) ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  // Ctrl+V with an image on the clipboard (a screenshot, a copied picture) attaches it
  const onPaste = (e: React.ClipboardEvent) => {
    const pasted = Array.from(e.clipboardData.files).find((f) => isImageFile(f.name, f.type));
    if (!pasted) return; // plain text pastes as usual
    e.preventDefault();
    if (pasted.size > MAX_ATTACHMENT_BYTES) return onError("The pasted image is larger than 2 MB.");
    const ext = (pasted.type.split("/")[1] || "png").replace("jpeg", "jpg");
    setFile(new File([pasted], `pasted-image-${Date.now()}.${ext}`, { type: pasted.type }));
    onError(null);
  };

  const visible = comments.filter((c) => (c["Comment Type"] ?? "Comment") === "Comment");
  const roots = visible.filter((c) => !c.ParentEntryNo);

  const lastAuthor = visible[visible.length - 1]?.["User Id"];
  // Only the newest request can still be answered
  const lastRequestNo = [...visible].reverse().find((x) => x.Kind === "ResolutionRequest")?.EntryNo;

  // New messages scroll into view when the reader is at the bottom or wrote the message;
  // otherwise they keep their place and get a "New messages" button
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (nearBottom.current || lastAuthor === me) {
      el.scrollTo({ top: el.scrollHeight });
      setNewBelow(false);
    } else {
      setNewBelow(true);
    }
  }, [visible.length, lastAuthor, me]);

  const onListScroll = () => {
    const el = listRef.current;
    if (!el) return;
    nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (nearBottom.current) setNewBelow(false);
  };

  const send = async (confirmed = false) => {
    if (!text.trim() && !file) return;
    if (outsiderNote && !acknowledged && !confirmed) {
      setAskConfirm(true);
      return;
    }
    setAskConfirm(false);
    if (confirmed) setAcknowledged(true);
    if (file && file.size > MAX_ATTACHMENT_BYTES) return onError(`${file.name} is larger than 2 MB.`);
    try {
      setSending(true);
      onError(null);
      await api.post("/create-comment", {
        TicketNo: ticketNo,
        CommentText: text,
        ParentEntryNo: replyTo?.EntryNo ?? 0,
        FileName: file?.name ?? "",
        Base64Content: file ? await fileToBase64(file) : "",
      });
      setText("");
      setFile(null);
      setReplyTo(null);
      if (fileInput.current) fileInput.current.value = "";
      await reload();
    } catch (err) {
      onError(apiError(err, "Failed to send the message."));
    } finally {
      setSending(false);
    }
  };

  const downloadAttachment = async (id: number) => {
    try {
      const res = await api.post("/get-ticket-attachment", { TicketNo: ticketNo, AttachmentId: id });
      downloadBase64(res.data.FileName, res.data.ContentType, res.data.Base64Content);
    } catch (err) {
      onError(apiError(err, "Failed to download the file."));
    }
  };

  // Admins only (BC checks it again)
  const deleteFile = async (c: TicketComment) => {
    if (!c.Attachment || !window.confirm(`Delete ${c.Attachment.FileName}? This cannot be undone.`)) return;
    try {
      setBusyEntry(c.EntryNo);
      onError(null);
      await api.post("/delete-ticket-attachment", { TicketNo: ticketNo, AttachmentId: c.Attachment.Id });
      await reload();
    } catch (err) {
      onError(apiError(err, "Failed to delete the attachment."));
    } finally {
      setBusyEntry(null);
    }
  };

  // A plain function (not a component) so the edit box keeps its focus while typing.
  // My own messages sit on the right with my avatar, everyone else's on the left.
  const renderItem = (c: TicketComment, reply?: boolean) => {
    const mine = Boolean(me) && c["User Id"] === me;
    return (
    <div key={c.EntryNo} className={`flex items-start gap-2 ${mine ? "flex-row-reverse" : ""} ${reply ? (mine ? "mr-6" : "ml-6") : ""}`}>
    <Avatar name={c["User Id"]} />
    <div
      className={`min-w-0 max-w-[80%] rounded-2xl border px-3 py-2 ${mine ? "rounded-tr-sm" : "rounded-tl-sm"} ${
        c.Kind === "ResolutionRequest"
          ? "border-amber-500/50 bg-amber-500/10"
          : c.Kind === "ResolutionAnswer" || c.Kind === "System"
            ? "border-line bg-hover italic"
            : mine
              ? "border-accent/30 bg-accent-soft"
              : "border-line bg-card"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span className="font-medium text-fg">{mine ? "You" : c["User Id"]}</span>
        <span>{formatDateTime(c.DateTime)}</span>
      </div>
      <p className="mt-1 whitespace-pre-wrap break-words text-sm">{c["Comment Text"]}</p>
      {c.Attachment && isImageFile(c.Attachment.FileName, c.Attachment.ContentType) ? (
        <ChatImage
          ticketNo={ticketNo}
          id={c.Attachment.Id}
          name={c.Attachment.FileName}
          onOpen={(src, name, id) => setLightbox({ src, name, id })}
          onError={onError}
        />
      ) : (
        c.Attachment && (
          <button onClick={() => downloadAttachment(c.Attachment!.Id)} className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs hover:bg-hover">
            <Paperclip className="h-3 w-3" /> {c.Attachment.FileName}
          </button>
        )
      )}
      {isAdminUser && c.Attachment && (
        <button type="button" onClick={() => deleteFile(c)} disabled={busyEntry === c.EntryNo} className="mt-1 flex items-center gap-1 text-xs text-muted hover:text-red-500">
          <Trash2 className="h-3 w-3" /> Delete file
        </button>
      )}
      {c.AttachmentDeleted && <p className="mt-2 text-xs italic text-muted">Attachment was removed.</p>}
      {c.Kind === "ResolutionRequest" && c.EntryNo === lastRequestNo && canAnswerResolution && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button onClick={() => onAnswerResolution(true)} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-sm font-semibold text-white hover:opacity-90">
            Yes, it is resolved
          </button>
          <button onClick={() => onAnswerResolution(false)} className="rounded-lg border border-line px-4 py-1.5 text-sm hover:bg-hover">
            No, not yet
          </button>
          {resolutionDueAt && <span className="text-xs text-muted">Marked as resolved automatically on {formatDateTime(resolutionDueAt)} if there is no answer.</span>}
        </div>
      )}
      {!reply && !c.Kind && (
        <button onClick={() => setReplyTo(c)} className="mt-2 flex items-center gap-1 text-xs font-medium text-accent hover:underline">
          <Reply className="h-3 w-3" /> Reply
        </button>
      )}
    </div>
    </div>
    );
  };

  return (
    <section className="flex h-[28rem] flex-col overflow-hidden rounded-xl lg:h-auto lg:min-h-48 lg:flex-1 border border-line bg-hover shadow-card">
      <h2 className="flex shrink-0 items-center justify-between border-b border-line bg-card px-4 py-2.5 text-sm font-medium">
        <span>Chat ({visible.length})</span>
        {canRequestResolution && (
          <button
            type="button"
            onClick={onRequestResolution}
            title={`Posts "Is this ticket resolved?" in the chat. If the requester does not answer in time, the ticket is marked as resolved.`}
            className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium hover:bg-hover"
          >
            Ask requester to confirm resolved
          </button>
        )}
        <span className="flex items-center gap-1.5 text-xs font-normal text-muted" title="New messages appear automatically">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Live
        </span>
      </h2>

      {/* The only scrollable area of the page */}
      <div className="relative min-h-0 flex-1">
      <div ref={listRef} onScroll={onListScroll} className="h-full space-y-2 overflow-y-auto p-3">
        {roots.length === 0 && <p className="py-6 text-center text-sm text-muted">No messages yet. Start the conversation.</p>}
        {roots.map((c) => (
          <div key={c.EntryNo} className="space-y-2">
            {renderItem(c)}
            {visible.filter((r) => r.ParentEntryNo === c.EntryNo).map((r) => renderItem(r, true))}
          </div>
        ))}
      </div>
      {newBelow && (
        <button
          onClick={() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" })}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-btn px-4 py-1.5 text-xs font-semibold text-btn-fg shadow-lg hover:opacity-90"
        >
          New messages ↓
        </button>
      )}
      </div>

      <div className="shrink-0 space-y-2 border-t border-line bg-card p-3">
        {askConfirm && outsiderNote && (
          <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-200">
            <p>{outsiderNote}</p>
            <div className="flex gap-2">
              <button onClick={() => send(true)} disabled={sending} className="rounded-md bg-amber-600 px-3 py-1 font-semibold text-white hover:bg-amber-700 disabled:opacity-60">
                Yes, send anyway
              </button>
              <button onClick={() => setAskConfirm(false)} className="rounded-md border border-amber-500/40 px-3 py-1 hover:bg-amber-500/20">
                Cancel
              </button>
            </div>
          </div>
        )}
        {replyTo && (
          <div className="flex items-center justify-between rounded-lg bg-accent-soft px-3 py-1.5 text-xs text-accent">
            <span className="truncate">Replying to {replyTo["User Id"]}</span>
            <button onClick={() => setReplyTo(null)} aria-label="Cancel reply"><X className="h-3.5 w-3.5" /></button>
          </div>
        )}
        {file && (
          <div className="flex items-center justify-between gap-3 rounded-lg bg-hover px-3 py-1.5 text-xs">
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="h-12 w-12 shrink-0 rounded-md border border-line object-cover" />
            )}
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
            <button onClick={() => { setFile(null); if (fileInput.current) fileInput.current.value = ""; }} aria-label="Remove file"><X className="h-3.5 w-3.5" /></button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            maxLength={2000}
            rows={2}
            onChange={(e) => setText(e.target.value)}
            onPaste={onPaste}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send(); }}
            placeholder="Write a message…"
            className={`${inputClass} max-h-28 resize-none`}
          />
          <input ref={fileInput} type="file" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <button onClick={() => fileInput.current?.click()} aria-label="Attach file" className="rounded-lg border border-line p-2.5 hover:bg-hover">
            <Paperclip className="h-4 w-4" />
          </button>
          <button onClick={() => send()} disabled={sending || (!text.trim() && !file)} className="flex items-center gap-1.5 rounded-lg bg-btn px-4 py-2.5 text-sm font-semibold text-btn-fg hover:opacity-90 disabled:opacity-60">
            <Send className="h-4 w-4" /> {sending ? "Sending…" : "Send"}
          </button>
        </div>
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/80 p-4"
          onClick={() => setLightbox(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox.src} alt={lightbox.name} className="max-h-[80vh] max-w-full rounded-lg object-contain" />
          <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => downloadAttachment(lightbox.id)} className="flex items-center gap-1.5 rounded-lg bg-btn px-3 py-1.5 text-sm font-semibold text-btn-fg hover:opacity-90">
              <Download className="h-4 w-4" /> Download
            </button>
            <button onClick={() => setLightbox(null)} className="rounded-lg border border-white/40 px-3 py-1.5 text-sm text-white hover:bg-white/10">
              Close
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
