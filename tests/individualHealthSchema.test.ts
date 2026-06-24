import { describe, expect, it } from "vitest";
import { individualHealthSchema } from "../src/services/productSchemas/individualHealth";

const validInput = {
  productType: "individual_health",
  applicant: {
    fullName: "Fatima Al Mansoori",
    dateOfBirth: "1988-03-14",
    phone: "0501234567",
    email: "fatima@example.com",
  },
  coverage: {
    tier: "standard",
    sumInsuredAed: 100_000,
    dependents: 1,
    preExistingConditions: false,
    smoker: false,
  },
};

describe("individualHealthSchema", () => {
  it("accepts a valid payload", () => {
    expect(individualHealthSchema.safeParse(validInput).success).toBe(true);
  });

  it("accepts a valid payload without optional email", () => {
    const { email, ...applicant } = validInput.applicant;
    const result = individualHealthSchema.safeParse({ ...validInput, applicant });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid productType", () => {
    const result = individualHealthSchema.safeParse({
      ...validInput,
      productType: "individual_motor",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a malformed dateOfBirth", () => {
    const result = individualHealthSchema.safeParse({
      ...validInput,
      applicant: { ...validInput.applicant, dateOfBirth: "14-03-1988" },
    });
    expect(result.success).toBe(false);
  });

  it("rejects a negative sumInsuredAed", () => {
    const result = individualHealthSchema.safeParse({
      ...validInput,
      coverage: { ...validInput.coverage, sumInsuredAed: -100 },
    });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid coverage tier", () => {
    const result = individualHealthSchema.safeParse({
      ...validInput,
      coverage: { ...validInput.coverage, tier: "gold" },
    });
    expect(result.success).toBe(false);
  });

  it("rejects a missing fullName", () => {
    const { fullName, ...rest } = validInput.applicant;
    const result = individualHealthSchema.safeParse({ ...validInput, applicant: rest });
    expect(result.success).toBe(false);
  });
});
