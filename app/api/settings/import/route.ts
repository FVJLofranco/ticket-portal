// api/settings/import  POST = add users from an Excel file; all rows are added or none
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

export async function POST(req: Request) {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const { Rows } = await req.json();
    if (!Array.isArray(Rows) || Rows.length === 0) {
      return NextResponse.json({ error: "There are no users to import." }, { status: 400 });
    }

    const parsed = parseBcValue(await ticketingService.ImportUsers(Rows, guard.userId));
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    // Business Central adds its own tracking id to the row error; it means nothing to the admin
    const message = (err as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error?.message;
    if (message?.startsWith("Row ")) {
      return NextResponse.json({ error: message.replace(/\s*CorrelationId:.*$/, "") }, { status: 400 });
    }
    return bcError(err, "Failed to import.");
  }
}
