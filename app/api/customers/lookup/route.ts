import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/src/db/client";
import { customers } from "@/src/db/schema";

export async function GET(request: Request) {
  const phone = new URL(request.url).searchParams.get("phone");
  if (!phone) {
    return NextResponse.json({ error: "phone query parameter is required" }, { status: 400 });
  }

  const [customer] = await db.select().from(customers).where(eq(customers.phone, phone)).limit(1);
  if (!customer) {
    return NextResponse.json({ error: "No customer found for this phone number" }, { status: 404 });
  }

  return NextResponse.json({ customer });
}
