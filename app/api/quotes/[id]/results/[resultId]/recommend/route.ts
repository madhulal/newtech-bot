import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/src/db/client";
import { quoteResults } from "@/src/db/schema";
import { writeAuditLog } from "@/src/services/auditLog";
import { requireStaff } from "@/src/services/requireStaff";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string; resultId: string }> },
) {
  const staffSession = await requireStaff();
  if (!staffSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: requestId, resultId } = await params;

  const [result] = await db
    .select()
    .from(quoteResults)
    .where(eq(quoteResults.id, resultId))
    .limit(1);
  if (!result || result.requestId !== requestId) {
    return NextResponse.json({ error: "Result not found" }, { status: 404 });
  }

  await db.update(quoteResults).set({ isRecommended: true }).where(eq(quoteResults.id, resultId));

  await writeAuditLog({
    staffId: staffSession.staffId,
    action: "recommendation_marked",
    requestId,
    details: { resultId, insurerCode: result.insurerCode },
  });

  return NextResponse.json({ ok: true });
}
