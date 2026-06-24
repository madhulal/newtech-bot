import type { QuoteRequestData } from "./connectors/types";

export interface ParentQuoteRequest {
  id: string;
  customerId: string;
  version: number;
  productType: string;
}

export interface NewQuoteRequestInput {
  customerId: string;
  staffId: string;
  productType: string;
  requestData: QuoteRequestData;
  version: number;
  parentRequestId: string | null;
}

/**
 * Builds the row to insert for a brand-new (non-resubmit) quote request.
 */
export function buildNewQuoteRequest(
  staffId: string,
  customerId: string,
  requestData: QuoteRequestData,
): NewQuoteRequestInput {
  return {
    customerId,
    staffId,
    productType: requestData.productType,
    requestData,
    version: 1,
    parentRequestId: null,
  };
}

/**
 * Builds the row to insert for a "resubmit with changes": same customer,
 * version incremented from the parent, parentRequestId pointing back to it.
 */
export function buildResubmitQuoteRequest(
  staffId: string,
  parent: ParentQuoteRequest,
  requestData: QuoteRequestData,
): NewQuoteRequestInput {
  return {
    customerId: parent.customerId,
    staffId,
    productType: requestData.productType,
    requestData,
    version: parent.version + 1,
    parentRequestId: parent.id,
  };
}
