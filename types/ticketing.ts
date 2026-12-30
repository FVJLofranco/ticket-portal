export type SessionUser = {
  UserId: string | null; // Ticketing User "User Name" (used as _CurrUserId in BC)
  user: {
    UserId: string | null;
    UserName: string | null;
    Email: string | null;
    Role: "User" | "Admin" | string | null;
    CompanyName: string | null; // free-text company the ticketing user belongs to
  };
};

export type Ticket = {
  TicketNo: string;
  Title: string;
  Description: string;
  TicketStatus: string;
  Priority: string;
  Category: string;
  Billable?: boolean;
  HoursRendered?: number;
  ResolutionStatus?: string; // Pending while the requester has not answered
  ResolutionDueAt?: string;
  CreatedBy: string;
  CreatedByCompany: string;
  UpdatedAt?: string;
  AssignedTo: string;
  Assignees?: { UserName: string }[];
  DueDate: string; // YYYY-MM-DD or empty
  IsOverdue: boolean;
  FirstResponseAt?: string;
  ResolvedAt?: string;
  CreatedAt?: string;
  AttachmentCount: number;
};

export type TicketOptions = {
  TicketStatuses: string[];
  Priorities: string[];
  Categories: string[];
  CategoryDetails?: { Name: string; Description: string }[];
};

export type TicketAttachment = {
  Id: number;
  FileName: string;
  FileExtension: string;
  ContentType: string;
  AttachedDate: string;
};

export type TicketComment = {
  EntryNo: number;
  ParentEntryNo: number;
  "Comment Type"?: string;
  Kind?: string; // ResolutionRequest, ResolutionAnswer or System; blank for a normal comment
  "Comment Text": string;
  "User Id": string;
  AttachmentId?: number;
  AttachmentDeleted?: boolean;
  Attachment?: { Id: number; FileName: string; ContentType: string };
  DateTime: string;
};

export type CountItem = { Name: string; Count: number };

export type AgentStats = {
  UserName: string;
  Open: number;
  InProgress: number;
  HighPriority: number;
  Overdue: number;
  Resolved: number;
};

export type Agent = { UserName: string; Role: string };

export type Dashboard = {
  Month: string;
  Total: number;
  ByStatus: CountItem[];
  ByCategory: CountItem[];
  ByCompany: CountItem[];
  DueToday: number;
  DueThisWeek: number;
  Overdue: number;
  Unassigned: number;
  AvgResponseHours: number;
  Agents: AgentStats[];
  Budget?: { Enforced: boolean; AvailableHours: number; NextExpiry?: string };
};

// ── Ticketing Setup ──────────────────────────────────────────────────────────
export type SetupAdmin = { UserName: string; Email: string; Active: boolean };
export type SetupUser = SetupAdmin & { UserType: string; CompanyName: string };
export type SetupVoucher = {
  EntryNo: number;
  VoucherNo: string;
  Description: string;
  Hours: number;
  HoursUsed: number;
  RemainingHours: number;
  StartingDate: string; // YYYY-MM-DD or empty
  ExpiryDate: string;
};

export type SetupData = {
  Code: string;
  Description: string;
  TicketNoSeries: string;
  NoSeriesOptions: string[];
  DueDaysLow: number;
  DueDaysMedium: number;
  DueDaysHigh: number;
  DueDaysCritical: number;
  ResolutionCooldownMinutes: number;
  Admins: SetupAdmin[];
  Users: SetupUser[];
  BlobAccountName: string;
  BlobContainerName: string;
  HasBlobAccountKey: boolean;
  EnforceTicketBudget: boolean;
  AvailableHours: number;
  Vouchers: SetupVoucher[];
  PortalBaseUrl: string;
  PortalLandingPage: string;
  PortalLink: string;
  TokenUrl: string;
  GrantType: string;
  ClientId: string;
  HasClientSecret: boolean;
  PowerAutomateScope: string;
  EmailNotificationEndpoint: string;
};
