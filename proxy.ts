import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { verifySession } from "./lib/session";

const PUBLIC_API = ["/api/otp-generation", "/api/otp-validation", "/api/logout"];

/**
 * Behind Azure (App Service / Front Door) req.url carries the internal host,
 * not the public domain. Rebuild the public origin from the forwarded headers.
 */
function getPublicOrigin(req: NextRequest): string {
  const first = (v: string | null) => v?.split(",")[0]?.trim() || null;
  const host =
    first(req.headers.get("x-forwarded-host")) ??
    first(req.headers.get("x-original-host")) ??
    first(req.headers.get("host")) ??
    req.nextUrl.host;
  const proto = first(req.headers.get("x-forwarded-proto")) ?? req.nextUrl.protocol.replace(":", "");
  return `${proto}://${host}`;
}

async function hasSession(req: NextRequest): Promise<boolean> {
  // One-time password session
  const cookie = req.cookies.get("auth_session")?.value;
  if (cookie) {
    try {
      await verifySession(cookie);
      return true;
    } catch {
      // fall through to the Microsoft session
    }
  }

  // Microsoft session. secureCookie must be explicit: behind Azure req.url is http, so
  // getToken would otherwise look for the wrong cookie name and never find the session.
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
    secureCookie: getPublicOrigin(req).startsWith("https://"),
  });
  return Boolean(token?.userName);
}

export async function proxy(req: NextRequest) {
  const pathname = req.nextUrl.pathname;
  const signedIn = await hasSession(req);

  // ── API routes ─────────────────────────────────────────────────────────────
  if (pathname.startsWith("/api/")) {
    if (PUBLIC_API.includes(pathname) || pathname.startsWith("/api/auth/") || signedIn) return NextResponse.next();
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  // ── Pages ──────────────────────────────────────────────────────────────────
  if (pathname === "/login") {
    if (signedIn) return NextResponse.redirect(new URL("/dashboard", getPublicOrigin(req)));
    return NextResponse.next();
  }

  if (pathname === "/") {
    return NextResponse.redirect(new URL(signedIn ? "/dashboard" : "/login", getPublicOrigin(req)));
  }

  if (!signedIn) {
    const loginUrl = new URL("/login", getPublicOrigin(req));
    loginUrl.searchParams.set("callbackUrl", pathname);
    const res = NextResponse.redirect(loginUrl);
    // Drop an expired or invalid cookie
    if (req.cookies.get("auth_session")) res.cookies.set("auth_session", "", { path: "/", maxAge: 0 });
    // A Microsoft session that is not a ticketing user is not signed in either
    for (const { name } of req.cookies.getAll()) {
      if (name.includes("next-auth.session-token")) res.cookies.set(name, "", { path: "/", maxAge: 0, secure: name.startsWith("__Secure-") });
    }
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
