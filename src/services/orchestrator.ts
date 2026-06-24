import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { quoteRequests, quoteResults } from "../db/schema";
import { activeConnectors } from "./connectors/index";
import type { InsurerConnector, NormalizedQuoteResult, QuoteRequestData } from "./connectors/types";
import { normalizeConnectorOutcome } from "./normalizer";
import { runWithTraceId } from "./traceContext";

// PRODUCTION TODO: Promise.allSettled fan-out is fine for the PoC's scale;
// production needs a real job queue (BullMQ/Redis) for retries, backoff, and
// surviving a restart mid-request.
export async function runOrchestration(
  requestId: string,
  requestData: QuoteRequestData,
  connectors: InsurerConnector[] = activeConnectors,
): Promise<NormalizedQuoteResult[]> {
  return runWithTraceId(randomUUID(), async () => {
    const outcomes = await Promise.allSettled(
      connectors.map((connector) => connector.getQuote(requestData)),
    );

    const normalized = outcomes.map((outcome, index) =>
      normalizeConnectorOutcome(connectors[index] as InsurerConnector, outcome),
    );

    // PRODUCTION TODO: emit per-connector success-rate/latency metrics here
    // (e.g. to a metrics backend), keyed by insurerCode, so a degrading
    // insurer integration is visible before staff notice it manually.

    await db.insert(quoteResults).values(
      normalized.map((result) => ({
        id: randomUUID(),
        requestId,
        insurerCode: result.insurerCode,
        insurerName: result.insurerName,
        tierUsed: result.tierUsed,
        status: result.status,
        normalizedData: JSON.stringify(result),
        rawExcerpt: result.rawExcerpt,
      })),
    );

    await db
      .update(quoteRequests)
      .set({ status: "complete" })
      .where(eq(quoteRequests.id, requestId));

    return normalized;
  });
}
