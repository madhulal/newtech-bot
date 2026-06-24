import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/src/db/client";
import { auditLog } from "@/src/db/schema";
import { writeAuditLog } from "@/src/services/auditLog";
import { requireStaff } from "@/src/services/requireStaff";

const AUDIT_LIST_LIMIT = 100;

export async function GET() {
  const staffSession = await requireStaff();
  if (!staffSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // RBAC note: this is the one place a role check is enforced in this PoC.
  // PRODUCTION TODO: `role` should drive real visibility scoping elsewhere too.
  if (staffSession.role !== "manager") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const entries = await db
    .select()
    .from(auditLog)
    .orderBy(desc(auditLog.timestamp))
    .limit(AUDIT_LIST_LIMIT);

  await writeAuditLog({
    staffId: staffSession.staffId,
    action: "admin_log_viewed",
  });

  return NextResponse.json({ entries });
}
