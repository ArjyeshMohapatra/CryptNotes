import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { HTTP_STATUS } from "@/libs/backend/utils";
import { applyCorsHeaders, isOriginAllowed } from "@/libs/cors";
import { checkRateLimit, getClientIp } from "@/libs/rate-limit";
import { SESSION_COOKIE_NAME } from "@/libs/session";

const RATE_LIMITED_AUTH_PATHS = new Set([
  "/api/auth/login",
  "/api/auth/signup",
]);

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

async function handleApiRequest(request: NextRequest) {
  const origin = request.headers.get("origin");
  const requestOrigin = request.nextUrl.origin;

  if (origin && !isOriginAllowed(origin, requestOrigin)) {
    return NextResponse.json(
      { error: "CORS origin not allowed" },
      { status: HTTP_STATUS.FORBIDDEN }
    );
  }

  if (request.method === "OPTIONS") {
    const preflight = new NextResponse(null, {
      status: HTTP_STATUS.NO_CONTENT,
    });
    return applyCorsHeaders(preflight, origin, requestOrigin);
  }

  if (RATE_LIMITED_AUTH_PATHS.has(request.nextUrl.pathname)) {
    const clientIp = getClientIp(request.headers);
    const rate = await checkRateLimit(`${clientIp}:${request.nextUrl.pathname}`);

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

  return applyCorsHeaders(NextResponse.next(), origin, requestOrigin);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/")) {
    return handleApiRequest(request);
  }

  const hasCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);

  if (pathname === "/") {
    return NextResponse.redirect(
      new URL(hasCookie ? "/notes" : "/auth/login", request.url)
    );
  }

  if (pathname.startsWith("/notes") && !hasCookie) {
    return NextResponse.redirect(new URL("/auth/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/notes/:path*", "/api/:path*"],
};
