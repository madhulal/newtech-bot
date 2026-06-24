import { computeDeductibleAed, computePremiumAed } from "./premium";
import type { InsurerConnector, NormalizedQuoteResult, QuoteRequestData } from "./types";

// Scaled down under Vitest so the suite stays fast; the simulated latency
// characteristic itself is what's under test, not the literal millisecond values.
const LATENCY_SCALE = process.env.VITEST ? 0.01 : 1;
const MIN_LATENCY_MS = 300 * LATENCY_SCALE;
const MAX_LATENCY_MS = 800 * LATENCY_SCALE;

function randomLatency(): number {
  return MIN_LATENCY_MS + Math.random() * (MAX_LATENCY_MS - MIN_LATENCY_MS);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * "API-style" insurer: fast, clean, always succeeds. Tier 1 only — there is
 * no real API underneath, just a timing/reliability profile.
 */
export const qicSim: InsurerConnector = {
  code: "QIC_SIM",
  name: "Qatar Insurance (simulated)",
  async getQuote(request: QuoteRequestData): Promise<NormalizedQuoteResult> {
    await sleep(randomLatency());

    const premiumAed = computePremiumAed(request, 1.0);
    const deductibleAed = computeDeductibleAed(request);

    return {
      insurerCode: "QIC_SIM",
      insurerName: "Qatar Insurance (simulated)",
      tierUsed: "api",
      status: "success",
      premiumAed,
      coverageSummary: `Individual Health — ${request.coverage.tier} tier, AED ${request.coverage.sumInsuredAed.toLocaleString()} sum insured`,
      deductibleAed,
      validityDays: 30,
      rawExcerpt: `QIC_SIM quote: ${request.coverage.tier} tier, premium AED ${premiumAed}`,
    };
  },
};
