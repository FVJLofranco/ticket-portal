// api/set-ticket-company  The company of a ticket an admin created (admins only)
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

export async function POST(req: Request) {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const { TicketNo, Company } = await req.json();
    if (!TicketNo) return NextResponse.json({ error: "Ticket number is required." }, { status: 400 });

    const parsed = parseBcValue(
      await ticketingService.SetTicketCompany(String(TicketNo), String(Company ?? "").slice(0, 100), guard.userId),
    );
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    return bcError(err, "Failed to set the company.");
  }
}
