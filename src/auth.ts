import { eq } from "drizzle-orm";
import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import { sqliteDrizzleAdapter } from "./auth/sqliteDrizzleAdapter";
import { authConfig } from "./auth.config";
import { db } from "./db/client";
import { staff, users } from "./db/schema";
import { writeAuditLog } from "./services/auditLog";
import { credentialsAuthorize } from "./services/credentialsAuthorize";

// PRODUCTION TODO: AUTH_SECRET and the OAuth client secrets below are read
// from plain env vars, which is fine for this PoC. Production needs a real
// secrets vault (AWS Secrets Manager / Azure Key Vault / HashiCorp Vault)
// rather than env vars on the deployment host.
const providers: NextAuthConfig["providers"] = [
  Credentials({
    credentials: {
      email: {},
      password: {},
    },
    authorize: (rawCredentials) => credentialsAuthorize(db, rawCredentials),
  }),
];

// OAuth, architected generically: a provider only appears once its env vars
// are set, so the login page never shows a "Sign in with X" button that
// quietly does nothing. Document in README which env vars activate which provider.
// PRODUCTION TODO: no OAuth provider is wired with real credentials yet.
// Set AUTH_GOOGLE_ID + AUTH_GOOGLE_SECRET to activate Google; set
// AUTH_MICROSOFT_ENTRA_ID_ID + AUTH_MICROSOFT_ENTRA_ID_SECRET +
// AUTH_MICROSOFT_ENTRA_ID_ISSUER to activate Microsoft Entra ID, once NewTech
// confirms which provider they'll use.
if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
  providers.push(Google);
}
if (
  process.env.AUTH_MICROSOFT_ENTRA_ID_ID &&
  process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET &&
  process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER
) {
  providers.push(MicrosoftEntraID);
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  adapter: sqliteDrizzleAdapter(db),
  providers,
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user }) {
      if (user?.id) {
        const [dbUser] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
        token.userType = dbUser?.userType;
        if (dbUser?.userType === "staff") {
          const [staffProfile] = await db
            .select()
            .from(staff)
            .where(eq(staff.userId, dbUser.id))
            .limit(1);
          token.role = staffProfile?.role;
          token.staffId = staffProfile?.id;
          if (staffProfile?.id) {
            await writeAuditLog({ staffId: staffProfile.id, action: "login" });
          }
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.userType = token.userType as "staff" | "customer" | undefined;
        session.user.role = token.role as "broker" | "manager" | undefined;
        session.user.staffId = token.staffId as string | undefined;
      }
      return session;
    },
  },
});
