// api/get-dashboard
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

export async function POST(req: Request) {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const { Month } = await req.json().catch(() => ({}));
    const month = /^\d{4}-\d{2}$/.test(String(Month ?? "")) ? String(Month) : "";

    const parsed = parseBcValue(await ticketingService.GetDashboard(guard.userId, month));
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    return bcError(err, "Failed to get the dashboard.");
  }
}
