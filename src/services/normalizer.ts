import type { InsurerConnector, NormalizedQuoteResult } from "./connectors/types";
import { redactFreeText } from "./piiRedaction";

/**
 * Converts a single connector's settled promise outcome into a
 * NormalizedQuoteResult, regardless of whether the connector succeeded,
 * flagged for review, or threw. This is the seam that keeps the orchestrator
 * and every downstream consumer unaware of *why* a connector failed — they
 * only ever see the common shape.
 */
export function normalizeConnectorOutcome(
  connector: InsurerConnector,
  outcome: PromiseSettledResult<NormalizedQuoteResult>,
): NormalizedQuoteResult {
  if (outcome.status === "rejected") {
    const reason =
      outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason);
    return {
      insurerCode: connector.code,
      insurerName: connector.name,
      tierUsed: "api",
      status: "failed",
      rawExcerpt: redactFreeText(`Connector failed: ${reason}`),
    };
  }

  const result = outcome.value;
  return {
    ...result,
    rawExcerpt: result.rawExcerpt ? redactFreeText(result.rawExcerpt) : undefined,
  };
}
