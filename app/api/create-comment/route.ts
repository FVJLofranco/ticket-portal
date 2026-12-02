// api/create-comment
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

export async function POST(req: Request) {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const { TicketNo, CommentText, ParentEntryNo, FileName, Base64Content } = await req.json();
    if (!TicketNo) return NextResponse.json({ error: "TicketNo is required" }, { status: 400 });
    if (!String(CommentText ?? "").trim() && !Base64Content) {
      return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
    }

    const parsed = parseBcValue(
      await ticketingService.CreateComment(
        TicketNo,
        CommentText ?? "",
        guard.userId,
        Number(ParentEntryNo) || 0,
        FileName ?? "",
        Base64Content ?? "",
      ),
    );
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    return bcError(err, "Failed to send the message.");
  }
}
