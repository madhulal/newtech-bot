import { computeDeductibleAed, computePremiumAed } from "./premium";
import type { InsurerConnector, NormalizedQuoteResult, QuoteRequestData } from "./types";

// Scaled down under Vitest so the suite stays fast; the simulated latency
// characteristic itself is what's under test, not the literal millisecond values.
const LATENCY_SCALE = process.env.VITEST ? 0.01 : 1;
const MIN_LATENCY_MS = 3000 * LATENCY_SCALE;
const MAX_LATENCY_MS = 6000 * LATENCY_SCALE;
const NEEDS_REVIEW_PROBABILITY = 0.2; // ~1 in 5 calls

function randomLatency(): number {
  return MIN_LATENCY_MS + Math.random() * (MAX_LATENCY_MS - MIN_LATENCY_MS);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * "Portal/RPA-style" insurer: slow, and occasionally needs manual review,
 * to demonstrate graceful degradation. Tier 1 only — there is no real RPA
 * underneath, just a timing/reliability profile.
 */
export const takafulEmaratSim: InsurerConnector = {
  code: "TAKAFUL_EMARAT_SIM",
  name: "Takaful Emarat (simulated)",
  async getQuote(request: QuoteRequestData): Promise<NormalizedQuoteResult> {
    await sleep(randomLatency());

    if (Math.random() < NEEDS_REVIEW_PROBABILITY) {
      return {
        insurerCode: "TAKAFUL_EMARAT_SIM",
        insurerName: "Takaful Emarat (simulated)",
        tierUsed: "rpa",
        status: "needs_review",
        rawExcerpt:
          "Portal automation could not confirm a clean quote — flagged for manual review.",
      };
    }

    const premiumAed = computePremiumAed(request, 0.92);
    const deductibleAed = computeDeductibleAed(request);

    return {
      insurerCode: "TAKAFUL_EMARAT_SIM",
      insurerName: "Takaful Emarat (simulated)",
      tierUsed: "rpa",
      status: "success",
      premiumAed,
      coverageSummary: `Individual Health — ${request.coverage.tier} tier, AED ${request.coverage.sumInsuredAed.toLocaleString()} sum insured`,
      deductibleAed,
      validityDays: 21,
      rawExcerpt: `TAKAFUL_EMARAT_SIM quote: ${request.coverage.tier} tier, premium AED ${premiumAed}`,
    };
  },
};
