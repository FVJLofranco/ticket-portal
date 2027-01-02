import { bcClient } from "./client";

// Web service name of codeunit 60402 "CLD Integration Management" in Business Central.
// Register it on the Web Services page (Object Type: Codeunit, Object ID: 60402,
// Service Name: TicketingAPI, Published: yes). Each procedure is then exposed as
// an OData action named "<ServiceName>_<ProcedureName>", with the AL parameter
// names (including the leading underscore) as the JSON body fields.
const SERVICE = "TicketingAPI";

type BCValue = { value: string };

class TicketingService {
  // ── Login ──────────────────────────────────────────────────────────────────
  async OTPGeneration(EmailAddress: string, VerificationType: string) {
    return bcClient.post<BCValue>(`${SERVICE}_OTPGeneration`, {
      _EmailAddress: EmailAddress,
      _VerificationType: VerificationType,
    });
  }

  async OTPValidation(EntryNo: string, OTP: string) {
    return bcClient.post<BCValue>(`${SERVICE}_OTPValidation`, {
      _EntryNo: EntryNo,
      _OTP: OTP,
    });
  }

  async LoginAuth(EmailAddress: string) {
    return bcClient.post<BCValue>(`${SERVICE}_LoginAuth`, {
      _EmailAddress: EmailAddress,
    });
  }



  // ── Resolution confirmation ────────────────────────────────────────────────
  async RequestResolution(TicketNo: string, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_RequestResolution`, { _TicketNo: TicketNo, _CurrUserId: CurrUserId });
  }

  // Admins only
  async DeleteTicketAttachment(TicketNo: string, AttachmentId: number, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_DeleteTicketAttachment`, { _TicketNo: TicketNo, _AttachmentId: AttachmentId, _CurrUserId: CurrUserId });
  }

  async AnswerResolution(TicketNo: string, Accept: boolean, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_AnswerResolution`, { _TicketNo: TicketNo, _Accept: Accept, _CurrUserId: CurrUserId });
  }

  // ── Ticketing Setup (admins only) ──────────────────────────────────────────
  async GetSetupData(CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_GetSetupData`, { _CurrUserId: CurrUserId });
  }

  async SaveSetupData(Payload: object, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_SaveSetupData`, {
      _Payload: JSON.stringify(Payload),
      _CurrUserId: CurrUserId,
    });
  }

  // Kind: User, Admin or Voucher
  async SaveSetupRow(Kind: string, Payload: object, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_SaveSetupRow`, {
      _Kind: Kind,
      _Payload: JSON.stringify(Payload),
      _CurrUserId: CurrUserId,
    });
  }

  // Adds new users only. One bad row raises an error, so none are added.
  async ImportUsers(Rows: object[], CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_ImportUsers`, {
      _Payload: JSON.stringify({ Rows }),
      _CurrUserId: CurrUserId,
    });
  }

  async DeleteSetupRow(Kind: string, Key: string, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_DeleteSetupRow`, { _Kind: Kind, _Key: Key, _CurrUserId: CurrUserId });
  }

  // Action: CreateContainer or SharePortalLink (Key = "User:<name>" / "Admin:<name>")
  async RunSetupAction(Action: string, Key: string, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_RunSetupAction`, { _Action: Action, _Key: Key, _CurrUserId: CurrUserId });
  }

  // ── Tickets ────────────────────────────────────────────────────────────────
  async GetTicketOptions() {
    return bcClient.post<BCValue>(`${SERVICE}_GetTicketOptions`, {});
  }

  async GetTicketList(CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_GetTicketList`, {
      _CurrUserId: CurrUserId,
    });
  }

  async GetTicket(TicketNo: string, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_GetTicket`, {
      _TicketNo: TicketNo,
      _CurrUserId: CurrUserId,
    });
  }

  // Blank TicketNo creates a new ticket; otherwise the ticket is updated.
  // Blank values are left unchanged on update.
  async UpsertTicket(
    TicketNo: string,
    Title: string,
    Description: string,
    Status: string,
    Priority: string,
    Category: string,
    Billable: string,
    HoursRendered: string,
    CurrUserId: string,
  ) {
    return bcClient.post<BCValue>(`${SERVICE}_UpsertTicket`, {
      _TicketNo: TicketNo,
      _Title: Title,
      _Description: Description,
      _Status: Status,
      _Priority: Priority,
      _Category: Category,
      _Billable: Billable,
      _HoursRendered: HoursRendered,
      _CurrUserId: CurrUserId,
    });
  }

  async DeleteTicket(TicketNo: string, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_DeleteTicket`, {
      _TicketNo: TicketNo,
      _CurrUserId: CurrUserId,
    });
  }

  // Unread chat messages on the tickets the user created or is assigned to
  async GetNotifications(CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_GetNotifications`, {
      _CurrUserId: CurrUserId,
    });
  }

  // The user has seen the chat of this ticket up to its newest message
  async MarkTicketRead(TicketNo: string, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_MarkTicketRead`, {
      _TicketNo: TicketNo,
      _CurrUserId: CurrUserId,
    });
  }

  // Changes whenever the ticket, its chat or its files change. Cheap enough to poll every few seconds.
  async GetTicketVersion(TicketNo: string, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_GetTicketVersion`, {
      _TicketNo: TicketNo,
      _CurrUserId: CurrUserId,
    });
  }

  // Admins only, on a ticket an admin created
  async SetTicketCompany(TicketNo: string, Company: string, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_SetTicketCompany`, {
      _TicketNo: TicketNo,
      _Company: Company,
      _CurrUserId: CurrUserId,
    });
  }

  // Blank AssignTo unassigns. Admins assign anyone; agents only take or release their own.
  async AssignTicket(TicketNo: string, AssignTo: string, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_AssignTicket`, {
      _TicketNo: TicketNo,
      _AssignTo: AssignTo,
      _CurrUserId: CurrUserId,
    });
  }

  // Agents and admins a ticket can be assigned to
  async GetAgents(CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_GetAgents`, {
      _CurrUserId: CurrUserId,
    });
  }

  // Month is "YYYY-MM"; blank covers every ticket
  async GetDashboard(CurrUserId: string, Month: string) {
    return bcClient.post<BCValue>(`${SERVICE}_GetDashboard`, {
      _CurrUserId: CurrUserId,
      _Month: Month,
    });
  }

  // ── Comments ───────────────────────────────────────────────────────────────
  async GetComments(TicketNo: string, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_GetComments`, {
      _TicketNo: TicketNo,
      _CurrUserId: CurrUserId,
    });
  }

  async CreateComment(
    TicketNo: string,
    CommentText: string,
    CurrUserId: string,
    ParentEntryNo: number = 0,
    // Empty strings when there is no file. Base64Content has no "data:...;base64," prefix.
    FileName: string = "",
    Base64Content: string = "",
  ) {
    return bcClient.post<BCValue>(`${SERVICE}_CreateComment`, {
      _TicketNo: TicketNo,
      _CommentText: CommentText,
      _CurrUserId: CurrUserId,
      _ParentEntryNo: ParentEntryNo,
      _FileName: FileName ?? "",
      _Base64Content: Base64Content ?? "",
    });
  }

  // ── Attachments ────────────────────────────────────────────────────────────
  async GetTicketAttachments(TicketNo: string, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_GetTicketAttachments`, {
      _TicketNo: TicketNo,
      _CurrUserId: CurrUserId,
    });
  }

  async GetTicketAttachment(TicketNo: string, AttachmentId: number, CurrUserId: string) {
    return bcClient.post<BCValue>(`${SERVICE}_GetTicketAttachment`, {
      _TicketNo: TicketNo,
      _AttachmentId: AttachmentId,
      _CurrUserId: CurrUserId,
    });
  }

  async UploadTicketAttachment(
    TicketNo: string,
    CurrUserId: string,
    FileName: string,
    Base64Content: string,
  ) {
    return bcClient.post<BCValue>(`${SERVICE}_UploadTicketAttachment`, {
      _TicketNo: TicketNo,
      _CurrUserId: CurrUserId,
      _FileName: FileName,
      _Base64Content: Base64Content,
    });
  }
}

export const ticketingService = new TicketingService();
