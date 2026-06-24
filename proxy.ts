import NextAuth from "next-auth";
import { authConfig } from "./src/auth.config";

// Edge-safe: uses auth.config.ts directly (no DB access), per the officially
// recommended Auth.js v5 config split.
// Next.js 16 renamed the "middleware" file convention to "proxy" — same
// runtime behavior, just a new file name and export name.
const { auth } = NextAuth(authConfig);

export const proxy = auth;

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
