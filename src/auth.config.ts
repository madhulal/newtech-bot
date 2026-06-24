import type { NextAuthConfig } from "next-auth";

// Edge-safe: no database imports here, so middleware.ts can use this on the
// edge runtime. The Credentials provider's authorize() (which needs DB access)
// lives in auth.ts, not here.
export const authConfig: NextAuthConfig = {
  pages: {
    signIn: "/login",
  },
  // PRODUCTION TODO: JWT sessions can't be killed server-side instantly — a
  // forcibly-revoked staff member's token remains valid until it expires.
  // Mitigate with a short expiry + refresh, and add a denylist check (e.g. a
  // `revokedTokens` table keyed by userId/userType + issued-at time) if
  // instant revocation becomes a real requirement.
  session: {
    strategy: "jwt",
  },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const { pathname } = request.nextUrl;
      const isPublicRoute = pathname === "/login" || pathname.startsWith("/api/auth");
      if (isPublicRoute) return true;
      return isLoggedIn;
    },
  },
};
