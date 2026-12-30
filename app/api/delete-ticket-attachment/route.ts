// api/delete-ticket-attachment  an admin deletes one file of a ticket
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

export async function POST(req: Request) {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const { TicketNo, AttachmentId } = await req.json();
    if (!TicketNo || typeof AttachmentId !== "number") {
      return NextResponse.json({ error: "TicketNo and AttachmentId are required" }, { status: 400 });
    }

    const parsed = parseBcValue(await ticketingService.DeleteTicketAttachment(TicketNo, AttachmentId, guard.userId));
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    return bcError(err, "Failed to delete the attachment.");
  }
}
