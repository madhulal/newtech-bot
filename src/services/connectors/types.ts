export type QuoteRequestData = {
  productType: "individual_health";
  applicant: {
    fullName: string;
    dateOfBirth: string; // ISO date
    phone: string;
    email?: string;
  };
  coverage: {
    tier: "basic" | "standard" | "premium";
    sumInsuredAed: number;
    dependents: number;
    preExistingConditions: boolean;
    preExistingDetails?: string;
    smoker: boolean;
  };
};
// Future: | { productType: "individual_motor"; ... }
// Future: | { productType: "small_contractor_all_risk"; ... }

export interface NormalizedQuoteResult {
  insurerCode: string;
  insurerName: string;
  tierUsed: "api" | "rpa" | "agentic" | "manual";
  status: "success" | "needs_review" | "failed";
  premiumAed?: number;
  coverageSummary?: string;
  deductibleAed?: number;
  validityDays?: number;
  rawExcerpt?: string; // short, PII-redacted excerpt for audit display
}

export interface InsurerConnector {
  code: string; // e.g. "QIC_SIM"
  name: string; // e.g. "Qatar Insurance (simulated)"
  getQuote(request: QuoteRequestData): Promise<NormalizedQuoteResult>;
}
