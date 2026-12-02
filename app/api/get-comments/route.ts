// api/get-comments
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

export async function POST(req: Request) {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const { TicketNo } = await req.json();
    if (!TicketNo) return NextResponse.json({ error: "TicketNo is required" }, { status: 400 });

    // BC returns the comments array, or { Status: "Failed" } when access is denied.
    const parsed = parseBcValue(await ticketingService.GetComments(TicketNo, guard.userId));
    if (Array.isArray(parsed)) return NextResponse.json(parsed);
    return failedResponse(parsed) ?? NextResponse.json([]);
  } catch (err) {
    return bcError(err, "Failed to load the chat.");
  }
}
