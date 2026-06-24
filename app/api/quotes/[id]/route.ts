import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/src/db/client";
import { quoteRequests, quoteResults } from "@/src/db/schema";
import { requireStaff } from "@/src/services/requireStaff";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const staffSession = await requireStaff();
  if (!staffSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const [quoteRequest] = await db
    .select()
    .from(quoteRequests)
    .where(eq(quoteRequests.id, id))
    .limit(1);
  if (!quoteRequest) {
    return NextResponse.json({ error: "Request not found" }, { status: 404 });
  }

  const results = await db.select().from(quoteResults).where(eq(quoteResults.requestId, id));

  return NextResponse.json({ request: quoteRequest, results });
}
