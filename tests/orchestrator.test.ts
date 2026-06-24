import { describe, expect, it } from "vitest";
import type { InsurerConnector, QuoteRequestData } from "../src/services/connectors/types";
import { normalizeConnectorOutcome } from "../src/services/normalizer";
import { buildNewQuoteRequest, buildResubmitQuoteRequest } from "../src/services/quoteVersioning";

const baseRequest: QuoteRequestData = {
  productType: "individual_health",
  applicant: {
    fullName: "Fatima Al Mansoori",
    dateOfBirth: "1988-03-14",
    phone: "0501234567",
  },
  coverage: {
    tier: "standard",
    sumInsuredAed: 100_000,
    dependents: 1,
    preExistingConditions: false,
    smoker: false,
  },
};

describe("quote resubmit versioning", () => {
  it("builds a brand-new request at version 1 with no parent", () => {
    const result = buildNewQuoteRequest("staff-1", "customer-1", baseRequest);
    expect(result.version).toBe(1);
    expect(result.parentRequestId).toBeNull();
    expect(result.customerId).toBe("customer-1");
  });

  it("builds a resubmit at parent.version + 1, linked to the parent", () => {
    const parent = {
      id: "req-14",
      customerId: "customer-1",
      version: 1,
      productType: "individual_health",
    };
    const result = buildResubmitQuoteRequest("staff-2", parent, {
      ...baseRequest,
      coverage: { ...baseRequest.coverage, sumInsuredAed: 150_000 },
    });

    expect(result.version).toBe(2);
    expect(result.parentRequestId).toBe("req-14");
    expect(result.customerId).toBe("customer-1");
    expect((result.requestData as QuoteRequestData).coverage.sumInsuredAed).toBe(150_000);
  });

  it("chains versions correctly across repeated resubmits", () => {
    const parent = {
      id: "req-14",
      customerId: "customer-1",
      version: 1,
      productType: "individual_health",
    };
    const v2 = buildResubmitQuoteRequest("staff-1", parent, baseRequest);
    const v3 = buildResubmitQuoteRequest(
      "staff-1",
      { ...parent, id: "req-15", version: v2.version },
      baseRequest,
    );

    expect(v2.version).toBe(2);
    expect(v3.version).toBe(3);
    expect(v3.parentRequestId).toBe("req-15");
  });
});

describe("orchestrator fan-out semantics (via normalizeConnectorOutcome)", () => {
  const failingConnector: InsurerConnector = {
    code: "FAIL_SIM",
    name: "Failing (simulated)",
    async getQuote() {
      throw new Error("simulated connector outage");
    },
  };

  const succeedingConnector: InsurerConnector = {
    code: "OK_SIM",
    name: "OK (simulated)",
    async getQuote() {
      return {
        insurerCode: "OK_SIM",
        insurerName: "OK (simulated)",
        tierUsed: "api",
        status: "success",
        premiumAed: 999,
      };
    },
  };

  it("one connector failing does not affect another's normalized result (Promise.allSettled semantics)", async () => {
    const outcomes = await Promise.allSettled([
      failingConnector.getQuote(baseRequest),
      succeedingConnector.getQuote(baseRequest),
    ]);

    const normalized = [
      normalizeConnectorOutcome(failingConnector, outcomes[0] as PromiseSettledResult<never>),
      normalizeConnectorOutcome(succeedingConnector, outcomes[1] as PromiseSettledResult<never>),
    ];

    expect(normalized[0]?.status).toBe("failed");
    expect(normalized[1]?.status).toBe("success");
    expect(normalized[1]?.premiumAed).toBe(999);
  });
});
