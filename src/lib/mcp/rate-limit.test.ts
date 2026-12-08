import { afterEach, describe, expect, it } from "vitest";
import {
  MCP_RATE_LIMIT_MAX,
  MCP_RATE_LIMIT_WINDOW_MS,
  checkRateLimit,
  resetRateLimits,
} from "@/lib/mcp/rate-limit";

describe("MCP rate limiter", () => {
  it("never allocates beyond 10,000 buckets and recovers after expiry", () => {
    resetRateLimits();
    for (let i = 0; i < 12_000; i++) checkRateLimit(`capacity-${i}`, 1000);
    const state = globalThis as typeof globalThis & { easycvMcpRateLimitBuckets: Map<string, unknown> };
    expect(state.easycvMcpRateLimitBuckets.size).toBe(10_000);
    expect(checkRateLimit("extra", 1001).allowed).toBe(false);
    expect(checkRateLimit("extra", 1001 + MCP_RATE_LIMIT_WINDOW_MS).allowed).toBe(true);
  });
  afterEach(() => {
    resetRateLimits();
  });

  it("allows requests under the limit and counts down", () => {
    resetRateLimits();
    const first = checkRateLimit("token-a");
    expect(first.allowed).toBe(true);
    expect(first.limit).toBe(MCP_RATE_LIMIT_MAX);
    expect(first.remaining).toBe(MCP_RATE_LIMIT_MAX - 1);
  });

  it("refuses requests past the limit with a retry-after", () => {
    resetRateLimits();
    for (let i = 0; i < MCP_RATE_LIMIT_MAX; i += 1) {
      expect(checkRateLimit("token-b").allowed).toBe(true);
    }
    const blocked = checkRateLimit("token-b");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(blocked.retryAfterSeconds * 1000).toBeLessThanOrEqual(MCP_RATE_LIMIT_WINDOW_MS);
  });

  it("keeps buckets per key", () => {
    resetRateLimits();
    checkRateLimit("token-c");
    const other = checkRateLimit("token-d");
    expect(other.remaining).toBe(MCP_RATE_LIMIT_MAX - 1);
  });

  it("starts a fresh window after the old one expires", () => {
    resetRateLimits();
    for (let i = 0; i < MCP_RATE_LIMIT_MAX; i += 1) {
      checkRateLimit("token-e");
    }
    expect(checkRateLimit("token-e").allowed).toBe(false);
    const afterWindow = checkRateLimit("token-e", Date.now() + MCP_RATE_LIMIT_WINDOW_MS + 1);
    expect(afterWindow.allowed).toBe(true);
    expect(afterWindow.remaining).toBe(MCP_RATE_LIMIT_MAX - 1);
  });
});
