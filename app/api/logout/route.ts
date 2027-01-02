import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST() {
  const cookieStore = await cookies();
  const expired = { expires: new Date(0), path: "/" };

  // One-time password session
  cookieStore.set("auth_session", "", expired);

  // Microsoft (next-auth) session, including its chunked cookies
  for (const { name } of cookieStore.getAll()) {
    if (name.includes("next-auth.session-token")) cookieStore.set(name, "", { ...expired, secure: name.startsWith("__Secure-") });
  }

  return NextResponse.json({ success: true, message: "Logged out" });
}
