import { eq } from "drizzle-orm";
import { db } from "@/src/db/client";
import { quoteRequests } from "@/src/db/schema";
import type { QuoteRequestData } from "@/src/services/connectors/types";
import { NewQuoteForm } from "./new-quote-form";

export default async function NewQuotePage({
  searchParams,
}: {
  searchParams: Promise<{ resubmitFrom?: string }>;
}) {
  const { resubmitFrom } = await searchParams;

  if (resubmitFrom) {
    const [parent] = await db
      .select()
      .from(quoteRequests)
      .where(eq(quoteRequests.id, resubmitFrom))
      .limit(1);

    if (parent) {
      const requestData = JSON.parse(parent.requestData) as QuoteRequestData;
      return (
        <NewQuoteForm
          initialCustomerId={parent.customerId}
          initialApplicant={requestData.applicant}
          initialCoverage={requestData.coverage}
          parentRequestId={parent.id}
        />
      );
    }
  }

  return <NewQuoteForm />;
}
