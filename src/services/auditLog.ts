import { randomUUID } from "node:crypto";
import { db } from "../db/client";
import { auditLog } from "../db/schema";
import { redactAuditDetails } from "./piiRedaction";
import { getTraceId } from "./traceContext";

export interface AuditEntry {
  staffId?: string;
  action: string;
  requestId?: string;
  details?: Record<string, unknown>;
}

export async function writeAuditLog(entry: AuditEntry): Promise<void> {
  const traceId = getTraceId();
  const redactedDetails = entry.details ? redactAuditDetails(entry.details) : undefined;

  await db.insert(auditLog).values({
    id: randomUUID(),
    staffId: entry.staffId,
    action: entry.action,
    requestId: entry.requestId,
    details: JSON.stringify({ ...redactedDetails, traceId }),
  });
}
