import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { HTTP_STATUS } from "@/libs/backend/utils";
import { applyCorsHeaders, isOriginAllowed } from "@/libs/cors";
import { checkRateLimit, getClientIp } from "@/libs/rate-limit";

function applyRateLimitHeaders(
  response: NextResponse,
  limit: number,
  remaining: number,
  resetAt: number
) {
  response.headers.set("X-RateLimit-Limit", String(limit));
  response.headers.set("X-RateLimit-Remaining", String(remaining));
  response.headers.set("X-RateLimit-Reset", String(Math.ceil(resetAt / 1000)));
}

export function proxy(request: NextRequest) {
  const origin = request.headers.get("origin");
  const requestOrigin = request.nextUrl.origin;

  if (origin && !isOriginAllowed(origin, requestOrigin)) {
    return NextResponse.json(
      { error: "CORS origin not allowed" },
      { status: HTTP_STATUS.FORBIDDEN }
    );
  }

  if (request.method === "OPTIONS") {
    const preflight = new NextResponse(null, { status: HTTP_STATUS.NO_CONTENT });
    return applyCorsHeaders(preflight, origin, requestOrigin);
  }

  const clientIp = getClientIp(request.headers);
  const rate = checkRateLimit(clientIp);

  if (!rate.allowed) {
    const limited = NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: HTTP_STATUS.TOO_MANY_REQUESTS }
    );
    limited.headers.set("Retry-After", String(rate.retryAfterSeconds));
    applyRateLimitHeaders(limited, rate.limit, 0, rate.resetAt);
    return applyCorsHeaders(limited, origin, requestOrigin);
  }

  const response = NextResponse.next();
  applyRateLimitHeaders(response, rate.limit, rate.remaining, rate.resetAt);
  return applyCorsHeaders(response, origin, requestOrigin);
}

export const config = {
  matcher: ["/api/:path*"],
};
