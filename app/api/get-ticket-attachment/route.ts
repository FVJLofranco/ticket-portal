// api/get-ticket-attachment  (returns FileName, ContentType, Base64Content)
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

export async function POST(req: Request) {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const { TicketNo, AttachmentId } = await req.json();
    if (!TicketNo) return NextResponse.json({ error: "TicketNo is required" }, { status: 400 });
    if (AttachmentId === undefined || AttachmentId === null || AttachmentId === "") {
      return NextResponse.json({ error: "AttachmentId is required" }, { status: 400 });
    }

    const parsed = parseBcValue(
      await ticketingService.GetTicketAttachment(TicketNo, Number(AttachmentId), guard.userId),
    );
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    return bcError(err, "Failed to get attachment.");
  }
}
