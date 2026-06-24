import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/src/db/client";
import { customers, quoteRequests, quoteResults } from "@/src/db/schema";
import { RecommendButton } from "./recommend-button";

export default async function QuoteComparisonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const [quoteRequest] = await db
    .select()
    .from(quoteRequests)
    .where(eq(quoteRequests.id, id))
    .limit(1);
  if (!quoteRequest) notFound();

  const [customer] = await db
    .select()
    .from(customers)
    .where(eq(customers.id, quoteRequest.customerId))
    .limit(1);
  const results = await db.select().from(quoteResults).where(eq(quoteResults.requestId, id));

  return (
    <div>
      <h2>
        Request #{quoteRequest.id} (v{quoteRequest.version}) — {customer?.fullName}
      </h2>
      {quoteRequest.parentRequestId && (
        <p>
          Resubmit of{" "}
          <Link href={`/quotes/${quoteRequest.parentRequestId}`}>
            request #{quoteRequest.parentRequestId}
          </Link>
        </p>
      )}
      <p>Status: {quoteRequest.status}</p>

      <table>
        <thead>
          <tr>
            <th>Insurer</th>
            <th>Tier used</th>
            <th>Status</th>
            <th>Premium (AED)</th>
            <th>Deductible (AED)</th>
            <th>Coverage</th>
            <th>Valid for</th>
            <th>Recommended</th>
          </tr>
        </thead>
        <tbody>
          {results.map((result) => (
            <tr
              key={result.id}
              style={result.status === "needs_review" ? { background: "#fff3cd" } : undefined}
            >
              <td>{result.insurerName}</td>
              <td>{result.tierUsed}</td>
              <td>{result.status === "needs_review" ? "⚠ Needs manual review" : result.status}</td>
              <td>
                {(result.normalizedData && JSON.parse(result.normalizedData).premiumAed) ?? "—"}
              </td>
              <td>
                {(result.normalizedData && JSON.parse(result.normalizedData).deductibleAed) ?? "—"}
              </td>
              <td>
                {(result.normalizedData && JSON.parse(result.normalizedData).coverageSummary) ??
                  "—"}
              </td>
              <td>
                {(result.normalizedData && JSON.parse(result.normalizedData).validityDays) ?? "—"}{" "}
                days
              </td>
              <td>
                {result.isRecommended ? (
                  "✓ Recommended"
                ) : result.status === "success" ? (
                  <RecommendButton requestId={quoteRequest.id} resultId={result.id} />
                ) : (
                  "—"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p>
        <Link href={`/?resubmitFrom=${quoteRequest.id}`}>Resubmit with changes</Link>
      </p>
    </div>
  );
}
