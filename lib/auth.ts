import type { NextAuthOptions } from "next-auth";
import AzureADProvider from "next-auth/providers/azure-ad";
import { ticketingService } from "@/services/business-central/ticketing";
import { parseBcValue } from "@/lib/api-helpers";

type LoginAuthResult = {
  Status?: string;
  Message?: string;
  Email?: string;
  UserName?: string;
  Role?: string;
  CompanyName?: string;
};

// "Continue with Microsoft": Microsoft proves who the person is, and the email it
// returns must belong to an active ticketing user in Business Central.
export const authOptions: NextAuthOptions = {
  providers: [
    AzureADProvider({
      clientId: process.env.CLIENT_ID!,
      clientSecret: process.env.CLIENT_SECRET!,
      tenantId: "organizations",
    }),
  ],
  pages: {
    signIn: "/login",
    error: "/login", // failed sign-ins land on /login?error=...
  },
  callbacks: {
    async signIn({ user, profile }) {
      const email =
        user.email ?? (profile as { preferred_username?: string } | undefined)?.preferred_username;
      if (!email) return false;

      try {
        const result = parseBcValue<LoginAuthResult>(await ticketingService.LoginAuth(email.trim()));
        if (!result || result.Status !== "Successful" || !result.UserName) return false;

        user.email = result.Email ?? email;
        user.userName = result.UserName;
        user.role = result.Role ?? "User";
        user.companyName = result.CompanyName ?? "";
        return true;
      } catch {
        // Any unexpected error means no access
        return false;
      }
    },

    async jwt({ token, user }) {
      if (user) {
        token.email = user.email ?? undefined;
        token.userName = user.userName;
        token.role = user.role;
        token.companyName = user.companyName;
      }
      return token;
    },

    async session({ session, token }) {
      session.user.email = token.email as string;
      session.user.userName = token.userName;
      session.user.role = token.role;
      session.user.companyName = token.companyName;
      return session;
    },
  },
};
