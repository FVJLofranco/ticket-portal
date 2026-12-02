// api/get-notifications  (polled for the bell: unread chat messages on my tickets)
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

export async function POST() {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const parsed = parseBcValue(await ticketingService.GetNotifications(guard.userId));
    return failedResponse(parsed) ?? NextResponse.json(parsed, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return bcError(err, "Failed to get notifications.");
  }
}
