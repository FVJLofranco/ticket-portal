// api/settings/action  CreateContainer, or SharePortalLink for one user or admin
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

const ACTIONS = ["CreateContainer", "SharePortalLink"];

export async function POST(req: Request) {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const { Action, Key } = await req.json();
    if (!ACTIONS.includes(Action)) return NextResponse.json({ error: "Unknown action." }, { status: 400 });

    const parsed = parseBcValue(await ticketingService.RunSetupAction(Action, String(Key ?? ""), guard.userId));
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    return bcError(err, "The action failed.");
  }
}
