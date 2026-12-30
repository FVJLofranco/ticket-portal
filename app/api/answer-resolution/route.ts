// api/answer-resolution  the requester answers Yes (resolved) or No (still open)
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

export async function POST(req: Request) {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const { TicketNo, Accept } = await req.json();
    if (!TicketNo || typeof Accept !== "boolean") {
      return NextResponse.json({ error: "TicketNo and Accept are required" }, { status: 400 });
    }

    const parsed = parseBcValue(await ticketingService.AnswerResolution(TicketNo, Accept, guard.userId));
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    return bcError(err, "Failed to send the answer.");
  }
}
