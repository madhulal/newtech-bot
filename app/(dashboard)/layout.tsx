import type { ReactNode } from "react";
import { auth, signOut } from "@/src/auth";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const session = await auth();

  return (
    <div>
      <nav>
        <a href="/">New Quote</a> | <a href="/history">History</a>
        {session?.user?.role === "manager" && (
          <>
            {" "}
            | <a href="/admin/audit">Audit Log</a>
          </>
        )}
        {" — "}
        {session?.user?.name} ({session?.user?.role}){" "}
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
          style={{ display: "inline" }}
        >
          <button type="submit">Sign out</button>
        </form>
      </nav>
      <hr />
      <main>{children}</main>
    </div>
  );
}
