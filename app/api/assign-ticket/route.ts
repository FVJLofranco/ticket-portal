// api/assign-ticket  (blank AssignTo = unassign; permissions are enforced in BC)
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

export async function POST(req: Request) {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const { TicketNo, AssignTo } = await req.json();
    if (!TicketNo) return NextResponse.json({ error: "TicketNo is required" }, { status: 400 });

    const parsed = parseBcValue(
      await ticketingService.AssignTicket(TicketNo, String(AssignTo ?? ""), guard.userId),
    );
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    return bcError(err, "Failed to assign the ticket.");
  }
}
