import { NextResponse } from "next/server";
import { getSession } from "./get-session";
import type { SessionUser } from "@/types/ticketing";

type Guard = { session: SessionUser; userId: string } | { response: NextResponse };

// Every portal API route calls this first: the BC user id always comes from the
// signed session cookie, never from the request body.
export async function requireSession(): Promise<Guard> {
  const session = await getSession();
  const userId = session?.user?.UserId ?? session?.UserId ?? null;
  if (!session || !userId) {
    return { response: NextResponse.json({ error: "Not signed in." }, { status: 401 }) };
  }
  return { session, userId };
}

// BC functions return their payload as a JSON string in `value`.
export function parseBcValue<T = Record<string, unknown>>(result: { value?: string } | null | undefined): T | null {
  try {
    return JSON.parse(result?.value || "null") as T | null;
  } catch {
    return null;
  }
}

// BC replies { Status: "Failed", Message } when it refuses an action (e.g. access denied).
export function failedResponse(parsed: unknown): NextResponse | null {
  const p = parsed as { Status?: string; Message?: string } | null;
  if (!p) return NextResponse.json({ error: "Empty response from Business Central." }, { status: 502 });
  if (p.Status === "Failed") {
    const denied = /access denied/i.test(p.Message ?? "");
    return NextResponse.json({ error: p.Message || "Request failed." }, { status: denied ? 403 : 400 });
  }
  return null;
}

export function bcError(err: unknown, fallback: string) {
  const e = err as { response?: { status?: number; data?: { error?: { message?: string } } }; message?: string };
  console.error("BC ERROR:", e?.message, JSON.stringify(e?.response?.data, null, 2));
  return NextResponse.json(
    { error: e?.response?.data?.error?.message || fallback },
    { status: e?.response?.status || 500 },
  );
}
