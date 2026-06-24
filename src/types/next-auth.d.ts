import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      userType?: "staff" | "customer";
      role?: "broker" | "manager";
      staffId?: string;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userType?: "staff" | "customer";
    role?: "broker" | "manager";
    staffId?: string;
  }
}
