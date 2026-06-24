import { auth } from "../auth";

export interface StaffSession {
  staffId: string;
  role: "broker" | "manager";
}

/**
 * Resolves the current session into a staff identity, or null if there isn't
 * one. Routes use this to return 401 for unauthenticated requests — every
 * route except the Auth.js routes and /api/customers/lookup must check this.
 */
export async function requireStaff(): Promise<StaffSession | null> {
  const session = await auth();
  if (!session?.user?.staffId || !session.user.role) return null;
  return { staffId: session.user.staffId, role: session.user.role };
}
