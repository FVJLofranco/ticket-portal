// api/get-ticket-options
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

export async function POST() {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const parsed = parseBcValue(await ticketingService.GetTicketOptions());
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    return bcError(err, "Failed to get ticket options.");
  }
}
