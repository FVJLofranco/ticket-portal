// api/otp-validation
import { NextResponse } from "next/server";
import { ticketingService } from "@/services/business-central/ticketing";
import { createSession } from "@/lib/session";
import { bcError, parseBcValue } from "@/lib/api-helpers";

type LoginAuthResult = {
  Status?: string;
  Message?: string;
  Email?: string;
  UserName?: string;
  Role?: string;
  CompanyName?: string;
};

export async function POST(req: Request) {
  try {
    const { EmailAddress, EntryNo, OTP } = await req.json();
    if (!EmailAddress || !EntryNo || !OTP) {
      return NextResponse.json({ error: "Verification code is required." }, { status: 400 });
    }

    const validation = await ticketingService.OTPValidation(String(EntryNo), String(OTP));
    const validationValue = String(validation?.value ?? "").trim().toLowerCase();
    if (validationValue !== "true" && validationValue !== "1") {
      return NextResponse.json({ success: false, error: "Invalid or expired code." }, { status: 401 });
    }

    // The code is valid; make sure the user is still an active ticketing user.
    const loginAuth = parseBcValue<LoginAuthResult>(
      await ticketingService.LoginAuth(String(EmailAddress).trim()),
    );
    if (!loginAuth || loginAuth.Status !== "Successful") {
      return NextResponse.json(
        { success: false, error: loginAuth?.Message || "Login failed." },
        { status: 401 },
      );
    }

    const user = {
      UserId: loginAuth.UserName ?? null,
      UserName: loginAuth.UserName ?? null,
      Email: loginAuth.Email ?? EmailAddress,
      Role: loginAuth.Role ?? "User",
      CompanyName: loginAuth.CompanyName ?? null,
    };

    const token = await createSession({ UserId: user.UserId, user });
    const res = NextResponse.json({ success: true, user });
    res.cookies.set("auth_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    return bcError(err, "Failed to verify code.");
  }
}
