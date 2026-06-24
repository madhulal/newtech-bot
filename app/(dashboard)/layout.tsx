import Link from "next/link";
import type { ReactNode } from "react";
import { auth, signOut } from "@/src/auth";

export default async function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  const session = await auth();

  return (
    <div>
      <nav>
        <Link href="/">New Quote</Link> | <Link href="/history">History</Link>
        {session?.user?.role === "manager" && (
          <>
            {" "}
            | <Link href="/admin/audit">Audit Log</Link>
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
