// api/otp-generation
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { bcError } from "@/lib/api-helpers";

export async function POST(req: Request) {
  try {
    const { EmailAddress } = await req.json();
    if (!EmailAddress) {
      return NextResponse.json({ error: "Email is required." }, { status: 400 });
    }

    const result = await ticketingService.OTPGeneration(String(EmailAddress).trim(), "Login");
    const entryNo = result?.value;
    if (!entryNo) {
      return NextResponse.json({ error: "Failed to send verification code." }, { status: 500 });
    }
    return NextResponse.json({ success: true, entryNo });
  } catch (err) {
    return bcError(err, "Failed to send verification code.");
  }
}
