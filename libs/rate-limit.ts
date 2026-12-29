import { RateLimiterPostgres, RateLimiterRes } from "rate-limiter-flexible";
import { pool } from "@/libs/db";

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
};

export const RATE_LIMIT_MAX = 20;
export const RATE_LIMIT_DURATION_SEC = 60;

const globalForRateLimit = globalThis as unknown as {
  __authRateLimiterPromise?: Promise<RateLimiterPostgres>;
};

function createAuthRateLimiter(): Promise<RateLimiterPostgres> {
  return new Promise((resolve, reject) => {
    const limiter = new RateLimiterPostgres(
      {
        storeClient: pool,
        tableName: "rate_limits",
        keyPrefix: "auth",
        points: RATE_LIMIT_MAX,
        duration: RATE_LIMIT_DURATION_SEC,
      },
      (err) => {
        if (err) {
          reject(err);
        } else {
          resolve(limiter);
        }
      }
    );
  });
}

function getAuthRateLimiter(): Promise<RateLimiterPostgres> {
  if (!globalForRateLimit.__authRateLimiterPromise) {
    globalForRateLimit.__authRateLimiterPromise = createAuthRateLimiter().catch(
      (err) => {
        globalForRateLimit.__authRateLimiterPromise = undefined;
        throw err;
      }
    );
  }
  return globalForRateLimit.__authRateLimiterPromise;
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "local";
}

export async function checkRateLimit(key: string): Promise<RateLimitResult> {
  try {
    const limiter = await getAuthRateLimiter();
    const res = await limiter.consume(key);
    return {
      allowed: true,
      limit: RATE_LIMIT_MAX,
      remaining: res.remainingPoints,
      resetAt: Date.now() + res.msBeforeNext,
      retryAfterSeconds: Math.max(1, Math.ceil(res.msBeforeNext / 1000)),
    };
  } catch (err) {
    if (err instanceof RateLimiterRes) {
      return {
        allowed: false,
        limit: RATE_LIMIT_MAX,
        remaining: 0,
        resetAt: Date.now() + err.msBeforeNext,
        retryAfterSeconds: Math.max(1, Math.ceil(err.msBeforeNext / 1000)),
      };
    }

    console.error("Rate limiter error:", err);
    return {
      allowed: true,
      limit: RATE_LIMIT_MAX,
      remaining: RATE_LIMIT_MAX,
      resetAt: Date.now() + RATE_LIMIT_DURATION_SEC * 1000,
      retryAfterSeconds: RATE_LIMIT_DURATION_SEC,
    };
  }
}
