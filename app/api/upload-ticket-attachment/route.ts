// api/upload-ticket-attachment  (2 MB limit, enforced in BC as well)
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

export async function POST(req: Request) {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const { TicketNo, FileName, Base64Content } = await req.json();
    if (!TicketNo) return NextResponse.json({ error: "TicketNo is required" }, { status: 400 });
    if (!FileName) return NextResponse.json({ error: "FileName is required" }, { status: 400 });
    if (!Base64Content) return NextResponse.json({ error: "Base64Content is required" }, { status: 400 });

    const parsed = parseBcValue(
      await ticketingService.UploadTicketAttachment(TicketNo, guard.userId, FileName, Base64Content),
    );
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    return bcError(err, "Failed to upload attachment.");
  }
}
