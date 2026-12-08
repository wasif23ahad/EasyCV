import { isIP } from "node:net";

/**
 * Reusable in-memory fixed-window HTTP rate limiter.
 *
 * Keyed by `<namespace>:<key>` on `globalThis` so Next.js route modules share
 * buckets within one Node process, with periodic pruning to cap memory usage.
 */

export interface HttpRateLimitOptions {
  namespace: string;
  key: string;
  maxRequests: number;
  windowMs: number;
  now?: number;
}

export interface HttpRateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

interface BucketEntry {
  windowStart: number;
  windowMs: number;
  count: number;
}

type GlobalHttpRateLimitState = {
  easycvHttpRateLimitBuckets?: Map<string, BucketEntry>;
};

export const MAX_TRACKED_BUCKETS = 10_000;
const globalLimiter = globalThis as unknown as GlobalHttpRateLimitState;

function getBuckets(): Map<string, BucketEntry> {
  if (!globalLimiter.easycvHttpRateLimitBuckets) {
    globalLimiter.easycvHttpRateLimitBuckets = new Map();
  }
  return globalLimiter.easycvHttpRateLimitBuckets;
}

function pruneExpiredBuckets(buckets: Map<string, BucketEntry>, now: number) {
  if (buckets.size < MAX_TRACKED_BUCKETS) return;
  for (const [bucketKey, entry] of buckets.entries()) {
    if (now - entry.windowStart >= entry.windowMs) {
      buckets.delete(bucketKey);
    }
  }
}

export function checkHttpRateLimit(
  options: HttpRateLimitOptions,
): HttpRateLimitDecision {
  const now = options.now ?? Date.now();
  const buckets = getBuckets();
  pruneExpiredBuckets(buckets, now);

  const compositeKey = `${options.namespace}:${options.key}`;
  const existing = buckets.get(compositeKey);
  if (!existing && buckets.size >= MAX_TRACKED_BUCKETS) {
    return { allowed: false, limit: options.maxRequests, remaining: 0, resetAt: now + options.windowMs, retryAfterSeconds: Math.max(1, Math.ceil(options.windowMs / 1000)) };
  }
  const withinWindow =
    existing !== undefined && now - existing.windowStart < options.windowMs;
  const windowStart = withinWindow ? existing.windowStart : now;
  const count = (withinWindow ? existing.count : 0) + 1;

  buckets.set(compositeKey, {
    windowStart,
    windowMs: options.windowMs,
    count,
  });

  const resetAt = windowStart + options.windowMs;
  const remaining = Math.max(0, options.maxRequests - count);
  return {
    allowed: count <= options.maxRequests,
    limit: options.maxRequests,
    remaining,
    resetAt,
    retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
  };
}

export function getClientIp(request: Request): string {
  // Only a loopback-bound app behind a proxy that overwrites X-Real-IP may opt in.
  if (process.env.TRUST_PROXY !== "true") return "direct";
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp && isIP(realIp) ? realIp : "unknown";
}

export function rateLimitExceededResponse(
  decision: HttpRateLimitDecision,
  message = "Too many requests. Please slow down and try again shortly.",
): Response {
  return Response.json(
    {
      error: "rate_limited",
      message,
      retryAfterSeconds: decision.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(decision.retryAfterSeconds),
        "X-RateLimit-Limit": String(decision.limit),
        "X-RateLimit-Remaining": String(decision.remaining),
        "X-RateLimit-Reset": String(Math.floor(decision.resetAt / 1000)),
        "Cache-Control": "no-store",
      },
    },
  );
}

export function resetHttpRateLimits(): void {
  getBuckets().clear();
}
