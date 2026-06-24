import { eq, like, or, type SQL } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/src/db/client";
import { customers, quoteRequests } from "@/src/db/schema";

export default async function HistoryPage({
  searchParams,
}: Readonly<{
  searchParams: Promise<{ phone?: string; customerName?: string }>;
}>) {
  const { phone, customerName } = await searchParams;

  const conditions: SQL[] = [];
  if (phone) conditions.push(like(customers.phone, `%${phone}%`));
  if (customerName) conditions.push(like(customers.fullName, `%${customerName}%`));

  const rows = await db
    .select({ request: quoteRequests, customer: customers })
    .from(quoteRequests)
    .innerJoin(customers, eq(quoteRequests.customerId, customers.id))
    .where(conditions.length > 0 ? or(...conditions) : undefined)
    .orderBy(quoteRequests.createdAt);

  return (
    <div>
      <h2>Request history</h2>
      <form method="get">
        <input name="phone" placeholder="Filter by phone" defaultValue={phone ?? ""} />
        <input name="customerName" placeholder="Filter by name" defaultValue={customerName ?? ""} />
        <button type="submit">Filter</button>
      </form>

      <ul>
        {rows.map(({ request, customer }) => (
          <li key={request.id}>
            <Link href={`/quotes/${request.id}`}>
              {customer.fullName} — {request.status} — v{request.version}
            </Link>
            {request.parentRequestId && (
              <>
                {" "}
                (resubmit of{" "}
                <Link href={`/quotes/${request.parentRequestId}`}>
                  request #{request.parentRequestId}
                </Link>
                )
              </>
            )}{" "}
            ({new Date(request.createdAt).toLocaleString()})
          </li>
        ))}
      </ul>
    </div>
  );
}
