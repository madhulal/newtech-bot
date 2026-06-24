import { randomUUID } from "node:crypto";
import { eq, like, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/src/db/client";
import { customers, quoteRequests } from "@/src/db/schema";
import { writeAuditLog } from "@/src/services/auditLog";
import { runOrchestration } from "@/src/services/orchestrator";
import { individualHealthSchema } from "@/src/services/productSchemas/individualHealth";
import { buildNewQuoteRequest, buildResubmitQuoteRequest } from "@/src/services/quoteVersioning";
import { checkRateLimit, getClientKey } from "@/src/services/rateLimit";
import { requireStaff } from "@/src/services/requireStaff";

const QUOTE_RATE_LIMIT = 20;
const QUOTE_RATE_WINDOW_MS = 60_000;

const createQuoteRequestSchema = z.object({
  customerId: z.string().min(1).optional(),
  parentRequestId: z.string().min(1).optional(),
  requestData: individualHealthSchema,
});

export async function POST(request: Request) {
  const staffSession = await requireStaff();
  if (!staffSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { allowed, retryAfterSeconds } = checkRateLimit(
    `quotes:${getClientKey(request)}`,
    QUOTE_RATE_LIMIT,
    QUOTE_RATE_WINDOW_MS,
  );
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many quote submissions. Try again shortly." },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
    );
  }

  const body = await request.json();
  const parsed = createQuoteRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }
  const { parentRequestId, requestData } = parsed.data;
  let customerId = parsed.data.customerId;

  let newRequest: ReturnType<typeof buildNewQuoteRequest>;
  if (parentRequestId) {
    const [parent] = await db
      .select()
      .from(quoteRequests)
      .where(eq(quoteRequests.id, parentRequestId))
      .limit(1);
    if (!parent) {
      return NextResponse.json({ error: "Parent request not found" }, { status: 400 });
    }
    // A resubmit always stays with the original customer, regardless of what
    // the form's phone-lookup field currently holds.
    newRequest = buildResubmitQuoteRequest(staffSession.staffId, parent, requestData);
    customerId = parent.customerId;
  } else {
    if (customerId) {
      const [customer] = await db
        .select()
        .from(customers)
        .where(eq(customers.id, customerId))
        .limit(1);
      if (!customer) {
        return NextResponse.json({ error: "Customer not found" }, { status: 400 });
      }
    } else {
      // No existing customer matched the phone lookup — create one (§6.2:
      // userId stays null, since this customer still has no login).
      customerId = randomUUID();
      await db.insert(customers).values({
        id: customerId,
        phone: requestData.applicant.phone,
        fullName: requestData.applicant.fullName,
        dateOfBirth: requestData.applicant.dateOfBirth,
        email: requestData.applicant.email,
      });
    }
    newRequest = buildNewQuoteRequest(staffSession.staffId, customerId, requestData);
  }

  const requestId = randomUUID();
  await db.insert(quoteRequests).values({
    id: requestId,
    customerId: newRequest.customerId,
    staffId: newRequest.staffId,
    productType: newRequest.productType,
    requestData: JSON.stringify(newRequest.requestData),
    version: newRequest.version,
    parentRequestId: newRequest.parentRequestId,
  });

  await writeAuditLog({
    staffId: staffSession.staffId,
    action: parentRequestId ? "quote_resubmitted" : "quote_submitted",
    requestId,
    details: { customerId, applicant: requestData.applicant },
  });

  const results = await runOrchestration(requestId, requestData);

  return NextResponse.json({ requestId, results }, { status: 201 });
}

export async function GET(request: Request) {
  const staffSession = await requireStaff();
  if (!staffSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const phone = url.searchParams.get("phone");
  const customerName = url.searchParams.get("customerName");

  const conditions = [];
  if (phone) conditions.push(like(customers.phone, `%${phone}%`));
  if (customerName) conditions.push(like(customers.fullName, `%${customerName}%`));

  const rows = await db
    .select({ request: quoteRequests, customer: customers })
    .from(quoteRequests)
    .innerJoin(customers, eq(quoteRequests.customerId, customers.id))
    .where(conditions.length > 0 ? or(...conditions) : undefined)
    .orderBy(quoteRequests.createdAt);

  return NextResponse.json({ requests: rows });
}
