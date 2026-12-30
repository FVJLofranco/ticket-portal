// api/settings/row  POST = add or change a user, admin or budget voucher, DELETE = remove one
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError, failedResponse, parseBcValue, requireSession } from "@/lib/api-helpers";

const KINDS = ["User", "Admin", "Voucher"];

export async function POST(req: Request) {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const { Kind, Payload } = await req.json();
    if (!KINDS.includes(Kind)) return NextResponse.json({ error: "Unknown row type." }, { status: 400 });

    const parsed = parseBcValue(await ticketingService.SaveSetupRow(Kind, Payload ?? {}, guard.userId));
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    return bcError(err, "Failed to save.");
  }
}

export async function DELETE(req: Request) {
  const guard = await requireSession();
  if ("response" in guard) return guard.response;

  try {
    const { Kind, Key } = await req.json();
    if (!KINDS.includes(Kind) || !Key) return NextResponse.json({ error: "Unknown row." }, { status: 400 });

    const parsed = parseBcValue(await ticketingService.DeleteSetupRow(Kind, String(Key), guard.userId));
    return failedResponse(parsed) ?? NextResponse.json(parsed);
  } catch (err) {
    return bcError(err, "Failed to delete.");
  }
}
