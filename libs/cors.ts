import type { NextResponse } from "next/server";

const DEFAULT_DEV_ORIGINS = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
];

export function getAllowedOrigins(): string[] {
  const configured = process.env.ALLOWED_ORIGINS
    ?.split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  if (configured && configured.length > 0) {
    return configured;
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (appUrl) {
    return [...DEFAULT_DEV_ORIGINS, appUrl];
  }

  return DEFAULT_DEV_ORIGINS;
}

export function isOriginAllowed(
  origin: string | null,
  requestOrigin: string
): boolean {
  if (!origin) return true;
  if (origin === requestOrigin) return true;
  return getAllowedOrigins().includes(origin);
}

export function applyCorsHeaders(
  response: NextResponse,
  origin: string | null,
  requestOrigin: string
): NextResponse {
  if (origin && isOriginAllowed(origin, requestOrigin)) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Access-Control-Allow-Credentials", "true");
    response.headers.set(
      "Access-Control-Allow-Methods",
      "GET, POST, PATCH, PUT, DELETE, OPTIONS"
    );
    response.headers.set(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization"
    );
    response.headers.set("Vary", "Origin");
  }
  return response;
}
