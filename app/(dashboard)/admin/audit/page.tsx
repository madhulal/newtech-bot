import { desc } from "drizzle-orm";
import { auth } from "@/src/auth";
import { db } from "@/src/db/client";
import { auditLog } from "@/src/db/schema";

const AUDIT_LIST_LIMIT = 100;

export default async function AuditLogPage() {
  const session = await auth();
  // RBAC note: this is the one place a role check is enforced in this PoC.
  if (session?.user?.role !== "manager") {
    return <p>Forbidden — manager role required.</p>;
  }

  const entries = await db
    .select()
    .from(auditLog)
    .orderBy(desc(auditLog.timestamp))
    .limit(AUDIT_LIST_LIMIT);

  return (
    <div>
      <h2>Audit log</h2>
      <table>
        <thead>
          <tr>
            <th>Time</th>
            <th>Staff</th>
            <th>Action</th>
            <th>Request</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id}>
              <td>{new Date(entry.timestamp).toLocaleString()}</td>
              <td>{entry.staffId ?? "—"}</td>
              <td>{entry.action}</td>
              <td>{entry.requestId ?? "—"}</td>
              <td>
                <code>{entry.details}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
