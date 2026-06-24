import NextAuth from "next-auth";
import { authConfig } from "./src/auth.config";

// Edge-safe: uses auth.config.ts directly (no DB access), per the officially
// recommended Auth.js v5 config split.
const { auth } = NextAuth(authConfig);

export const middleware = auth;

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
