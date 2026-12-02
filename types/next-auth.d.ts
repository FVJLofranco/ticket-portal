import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      email?: string;
      userName?: string;
      role?: string;
      companyName?: string;
    };
  }

  interface User {
    userName?: string;
    role?: string;
    companyName?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userName?: string;
    role?: string;
    companyName?: string;
  }
}
