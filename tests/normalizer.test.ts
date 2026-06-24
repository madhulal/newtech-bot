import { describe, expect, it } from "vitest";
import type { InsurerConnector, NormalizedQuoteResult } from "../src/services/connectors/types";
import { normalizeConnectorOutcome } from "../src/services/normalizer";

const connector: InsurerConnector = {
  code: "QIC_SIM",
  name: "Qatar Insurance (simulated)",
  async getQuote() {
    throw new Error("not used directly in this test");
  },
};

describe("normalizeConnectorOutcome", () => {
  it("passes through a fulfilled success result, redacting rawExcerpt", () => {
    const result: NormalizedQuoteResult = {
      insurerCode: "QIC_SIM",
      insurerName: "Qatar Insurance (simulated)",
      tierUsed: "api",
      status: "success",
      premiumAed: 1200,
      rawExcerpt: "contact fatima@example.com for details",
    };
    const outcome = normalizeConnectorOutcome(connector, {
      status: "fulfilled",
      value: result,
    });

    expect(outcome.status).toBe("success");
    expect(outcome.premiumAed).toBe(1200);
    expect(outcome.rawExcerpt).toBe("contact [redacted-email] for details");
  });

  it("passes through a fulfilled needs_review result unchanged in shape", () => {
    const result: NormalizedQuoteResult = {
      insurerCode: "TAKAFUL_EMARAT_SIM",
      insurerName: "Takaful Emarat (simulated)",
      tierUsed: "rpa",
      status: "needs_review",
    };
    const outcome = normalizeConnectorOutcome(connector, { status: "fulfilled", value: result });

    expect(outcome.status).toBe("needs_review");
    expect(outcome.premiumAed).toBeUndefined();
  });

  it("converts a rejected outcome into a failed NormalizedQuoteResult", () => {
    const outcome = normalizeConnectorOutcome(connector, {
      status: "rejected",
      reason: new Error("connector timed out"),
    });

    expect(outcome.status).toBe("failed");
    expect(outcome.insurerCode).toBe("QIC_SIM");
    expect(outcome.rawExcerpt).toContain("connector timed out");
  });

  it("redacts PII in the rejection reason before it becomes rawExcerpt", () => {
    const outcome = normalizeConnectorOutcome(connector, {
      status: "rejected",
      reason: new Error("failed for fatima@example.com"),
    });

    expect(outcome.rawExcerpt).toContain("[redacted-email]");
  });

  it("handles a non-Error rejection reason", () => {
    const outcome = normalizeConnectorOutcome(connector, {
      status: "rejected",
      reason: "plain string failure",
    });

    expect(outcome.status).toBe("failed");
    expect(outcome.rawExcerpt).toContain("plain string failure");
  });

  it("leaves rawExcerpt undefined when the result has none", () => {
    const result: NormalizedQuoteResult = {
      insurerCode: "QIC_SIM",
      insurerName: "Qatar Insurance (simulated)",
      tierUsed: "api",
      status: "success",
    };
    const outcome = normalizeConnectorOutcome(connector, { status: "fulfilled", value: result });

    expect(outcome.rawExcerpt).toBeUndefined();
  });
});
