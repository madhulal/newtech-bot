import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { handlers } from "@/src/auth";
import { checkRateLimit, getClientKey } from "@/src/services/rateLimit";

const AUTH_RATE_LIMIT = 10;
const AUTH_RATE_WINDOW_MS = 60_000;

export const { GET } = handlers;

export async function POST(request: NextRequest) {
  const { allowed, retryAfterSeconds } = checkRateLimit(
    `auth:${getClientKey(request)}`,
    AUTH_RATE_LIMIT,
    AUTH_RATE_WINDOW_MS,
  );
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Try again shortly." },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
    );
  }
  return handlers.POST(request);
}
