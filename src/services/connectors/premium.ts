import type { QuoteRequestData } from "./types";

const TIER_MULTIPLIER: Record<QuoteRequestData["coverage"]["tier"], number> = {
  basic: 1,
  standard: 1.5,
  premium: 2.2,
};

/**
 * A simple, plausible premium calculation so different insurers (and
 * different requests) genuinely produce different numbers in the comparison
 * view, rather than hardcoded identical values. `insurerFactor` lets each
 * connector apply its own pricing personality on top of the shared base.
 */
export function computePremiumAed(request: QuoteRequestData, insurerFactor: number): number {
  const { coverage } = request;
  const base = coverage.sumInsuredAed * 0.015 * TIER_MULTIPLIER[coverage.tier];
  const dependentLoad = coverage.dependents * 350;
  const smokerLoad = coverage.smoker ? base * 0.15 : 0;
  const preExistingLoad = coverage.preExistingConditions ? base * 0.25 : 0;

  const total = (base + dependentLoad + smokerLoad + preExistingLoad) * insurerFactor;
  return Math.round(total);
}

export function computeDeductibleAed(request: QuoteRequestData): number {
  const tierDeductible: Record<QuoteRequestData["coverage"]["tier"], number> = {
    basic: 1000,
    standard: 500,
    premium: 0,
  };
  return tierDeductible[request.coverage.tier];
}
