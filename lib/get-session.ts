import { cookies } from "next/headers";
import { getServerSession } from "next-auth";
import { verifySession } from "./session";
import { authOptions } from "./auth";
import type { SessionUser } from "@/types/ticketing";

export async function getSession(): Promise<SessionUser | null> {
  // 1. Email + one-time password login
  const cookieStore = await cookies();
  const token = cookieStore.get("auth_session")?.value;
  if (token) {
    try {
      return (await verifySession(token)) as unknown as SessionUser;
    } catch {
      // fall through to the Microsoft session
    }
  }

  // 2. Continue with Microsoft
  const microsoft = await getServerSession(authOptions);
  const user = microsoft?.user;
  if (user?.email && user.userName) {
    return {
      UserId: user.userName,
      user: {
        UserId: user.userName,
        UserName: user.userName,
        Email: user.email,
        Role: user.role ?? "User",
        CompanyName: user.companyName ?? null,
      },
    };
  }

  return null;
}
