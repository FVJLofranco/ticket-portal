// api/settings  GET = the whole Ticketing Setup, PUT = save fields (admins only; BC enforces it)
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

export async function GET() {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const parsed = parseBcValue(await ticketingService.GetSetupData(guard.userId));
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    return bcError(err, "Failed to load the ticketing setup.");
  }
}

export async function PUT(req: Request) {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const payload = await req.json();
    const parsed = parseBcValue(await ticketingService.SaveSetupData(payload ?? {}, guard.userId));
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    return bcError(err, "Failed to save the ticketing setup.");
  }
}
