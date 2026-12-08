/**
 * In-memory fixed-window rate limiting for the MCP endpoint.
 *
 * Keyed by token hash (one bucket per token). State lives on `globalThis` so
 * dev-mode module reloads share one limiter. The limit is generous in v1 and
 * exists to stop runaway agents, not to bill usage.
 */

export const MCP_RATE_LIMIT_WINDOW_MS = 60_000;

const DEFAULT_RATE_LIMIT_MAX = 120;

export const MCP_RATE_LIMIT_MAX = (() => {
  const raw = Number(process.env.MCP_RATE_LIMIT_MAX);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_RATE_LIMIT_MAX;
})();

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Epoch ms when the current window resets. */
  resetAt: number;
  /** Seconds until reset (for the Retry-After header). */
  retryAfterSeconds: number;
}

type GlobalRateLimitState = {
  easycvMcpRateLimitBuckets?: Map<string, { windowStart: number; count: number }>;
};

const globalRateLimit = globalThis as unknown as GlobalRateLimitState;

function getBuckets(): Map<string, { windowStart: number; count: number }> {
  if (!globalRateLimit.easycvMcpRateLimitBuckets) {
    globalRateLimit.easycvMcpRateLimitBuckets = new Map();
  }
  return globalRateLimit.easycvMcpRateLimitBuckets;
}

/** Count one request against `key` and decide whether it may proceed. */
export function checkRateLimit(key: string, now = Date.now()): RateLimitDecision {
  const buckets = getBuckets();
  const capacity = { allowed: false, limit: MCP_RATE_LIMIT_MAX, remaining: 0, resetAt: now + MCP_RATE_LIMIT_WINDOW_MS, retryAfterSeconds: 60 };
  const existing = buckets.get(key);
  if (buckets.size >= 10_000) { for (const [k,v] of buckets) if (now - v.windowStart >= MCP_RATE_LIMIT_WINDOW_MS) buckets.delete(k); }
  if (!existing && buckets.size >= 10_000) return { ...capacity, allowed: false, remaining: 0 };
  const windowStart = existing && now - existing.windowStart < MCP_RATE_LIMIT_WINDOW_MS
    ? existing.windowStart
    : now;

  const count = (existing && windowStart === existing.windowStart ? existing.count : 0) + 1;
  buckets.set(key, { windowStart, count });

  const resetAt = windowStart + MCP_RATE_LIMIT_WINDOW_MS;
  const remaining = Math.max(0, MCP_RATE_LIMIT_MAX - count);
  return {
    allowed: count <= MCP_RATE_LIMIT_MAX,
    limit: MCP_RATE_LIMIT_MAX,
    remaining,
    resetAt,
    retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
  };
}

/** Test hook: clear every bucket. */
export function resetRateLimits(): void {
  getBuckets().clear();
}
