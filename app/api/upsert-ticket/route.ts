// api/upsert-ticket  (blank TicketNo = new ticket)
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

export async function POST(req: Request) {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const { TicketNo, Title, Description, Status, Priority, Category } = await req.json();
    if (!TicketNo && !String(Title ?? "").trim()) {
      return NextResponse.json({ error: "Title is required." }, { status: 400 });
    }

    const parsed = parseBcValue(
      await ticketingService.UpsertTicket(
        TicketNo ?? "",
        String(Title ?? "").slice(0, 100),
        String(Description ?? "").slice(0, 2048),
        Status ?? "",
        Priority ?? "",
        Category ?? "",
        guard.userId,
      ),
    );
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    return bcError(err, "Failed to save ticket.");
  }
}
