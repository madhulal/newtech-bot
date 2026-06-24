import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { db as Db } from "../db/client";
import { users } from "../db/schema";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export interface AuthorizedUser {
  id: string;
  email: string;
  name: string | null;
}

/**
 * The Credentials provider's authorize() logic, extracted as a pure function
 * of (db, rawCredentials) so it's testable without invoking next-auth's
 * provider wrapper directly.
 */
export async function credentialsAuthorize(
  db: typeof Db,
  rawCredentials: unknown,
): Promise<AuthorizedUser | null> {
  const parsed = credentialsSchema.safeParse(rawCredentials);
  if (!parsed.success) return null;
  const { email, password } = parsed.data;

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user?.passwordHash) return null;

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) return null;

  return { id: user.id, email: user.email, name: user.name };
}
