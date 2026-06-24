import { describe, expect, it } from "vitest";
import { qicSim } from "../src/services/connectors/qicSim";
import { takafulEmaratSim } from "../src/services/connectors/takafulEmaratSim";
import type { QuoteRequestData } from "../src/services/connectors/types";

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

describe("qicSim", () => {
  it("always returns status success", async () => {
    const result = await qicSim.getQuote(baseRequest);
    expect(result.status).toBe("success");
    expect(result.tierUsed).toBe("api");
  });

  it("computes a positive premium that varies with sum insured", async () => {
    const low = await qicSim.getQuote(baseRequest);
    const high = await qicSim.getQuote({
      ...baseRequest,
      coverage: { ...baseRequest.coverage, sumInsuredAed: 500_000 },
    });
    expect(low.premiumAed).toBeGreaterThan(0);
    expect(high.premiumAed).toBeGreaterThan(low.premiumAed as number);
  });

  it("loads the premium for smoker and pre-existing conditions", async () => {
    const clean = await qicSim.getQuote(baseRequest);
    const loaded = await qicSim.getQuote({
      ...baseRequest,
      coverage: { ...baseRequest.coverage, smoker: true, preExistingConditions: true },
    });
    expect(loaded.premiumAed).toBeGreaterThan(clean.premiumAed as number);
  });
});

describe("takafulEmaratSim", () => {
  it("returns either success or needs_review", async () => {
    const result = await takafulEmaratSim.getQuote(baseRequest);
    expect(["success", "needs_review"]).toContain(result.status);
    expect(result.tierUsed).toBe("rpa");
  });

  it("produces a premium on success", async () => {
    let result = await takafulEmaratSim.getQuote(baseRequest);
    let attempts = 0;
    while (result.status !== "success" && attempts < 20) {
      result = await takafulEmaratSim.getQuote(baseRequest);
      attempts++;
    }
    expect(result.status).toBe("success");
    expect(result.premiumAed).toBeGreaterThan(0);
  });

  it("eventually returns needs_review across repeated calls", async () => {
    const statuses = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const result = await takafulEmaratSim.getQuote(baseRequest);
      statuses.add(result.status);
      if (statuses.has("needs_review")) break;
    }
    expect(statuses.has("needs_review")).toBe(true);
  });
});
