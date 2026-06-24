import { and, eq } from "drizzle-orm";
import type { Adapter } from "next-auth/adapters";
import type { db as Db } from "../db/client";
import { accounts, users } from "../db/schema";

// PRODUCTION TODO: this is a minimal, hand-written port of
// @auth/drizzle-adapter's lib/sqlite.js, scoped to exactly the
// users/accounts columns this project defines. It exists because
// @auth/drizzle-adapter@1.11.2's top-level DrizzleAdapter() unconditionally
// imports drizzle-orm/pg-core, whose exports changed in drizzle-orm's 1.0
// line (which this project needs for the node:sqlite driver) — that import
// throws even though only the sqlite path is ever used here. Re-evaluate once
// @auth/drizzle-adapter ships a release compatible with drizzle-orm 1.x, and
// switch back to the upstream adapter.
//
// Only the methods exercised by this project's auth flow are implemented:
// user lookup/creation and OAuth account linking. No sessions table exists
// (JWT strategy, see CLAUDE.md non-negotiable 3) and no email/WebAuthn
// providers are configured, so those adapter methods are intentionally absent.
export function sqliteDrizzleAdapter(client: typeof Db): Adapter {
  return {
    async createUser(data) {
      const [created] = await client
        .insert(users)
        .values({
          id: data.id,
          email: data.email,
          name: data.name,
          image: data.image,
          emailVerified: data.emailVerified,
          userType: "staff",
        })
        .returning();
      if (!created) throw new Error("Failed to create user.");
      return { ...created, emailVerified: created.emailVerified ?? null };
    },
    async getUser(id) {
      const [user] = await client.select().from(users).where(eq(users.id, id)).limit(1);
      return user ? { ...user, emailVerified: user.emailVerified ?? null } : null;
    },
    async getUserByEmail(email) {
      const [user] = await client.select().from(users).where(eq(users.email, email)).limit(1);
      return user ? { ...user, emailVerified: user.emailVerified ?? null } : null;
    },
    async updateUser(data) {
      if (!data.id) throw new Error("No user id.");
      const [updated] = await client
        .update(users)
        .set(data)
        .where(eq(users.id, data.id))
        .returning();
      if (!updated) throw new Error("User not found.");
      return { ...updated, emailVerified: updated.emailVerified ?? null };
    },
    async deleteUser(id) {
      await client.delete(users).where(eq(users.id, id));
    },
    async linkAccount(data) {
      await client.insert(accounts).values({ id: crypto.randomUUID(), ...data });
    },
    async unlinkAccount({ provider, providerAccountId }) {
      await client
        .delete(accounts)
        .where(
          and(eq(accounts.provider, provider), eq(accounts.providerAccountId, providerAccountId)),
        );
    },
    async getUserByAccount({ provider, providerAccountId }) {
      const [result] = await client
        .select({ user: users })
        .from(accounts)
        .innerJoin(users, eq(accounts.userId, users.id))
        .where(
          and(eq(accounts.provider, provider), eq(accounts.providerAccountId, providerAccountId)),
        )
        .limit(1);
      return result ? { ...result.user, emailVerified: result.user.emailVerified ?? null } : null;
    },
  };
}
