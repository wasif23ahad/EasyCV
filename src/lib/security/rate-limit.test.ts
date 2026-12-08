import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkHttpRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  resetHttpRateLimits,
  MAX_TRACKED_BUCKETS,
} from "./rate-limit";

describe("shared HTTP rate limiter", () => {
  afterEach(() => vi.unstubAllEnvs());
  beforeEach(() => {
    resetHttpRateLimits();
  });

  it("enforces per-namespace fixed windows and resets cleanly after expiry", () => {
    const t0 = 1_750_000_000_000;
    const first = checkHttpRateLimit({
      namespace: "auth",
      key: "203.0.113.5",
      maxRequests: 2,
      windowMs: 60_000,
      now: t0,
    });
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);

    const second = checkHttpRateLimit({
      namespace: "auth",
      key: "203.0.113.5",
      maxRequests: 2,
      windowMs: 60_000,
      now: t0 + 1000,
    });
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);

    const blocked = checkHttpRateLimit({
      namespace: "auth",
      key: "203.0.113.5",
      maxRequests: 2,
      windowMs: 60_000,
      now: t0 + 2000,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(58);

    // Different namespace is isolated
    const otherNs = checkHttpRateLimit({
      namespace: "pdf",
      key: "203.0.113.5",
      maxRequests: 2,
      windowMs: 60_000,
      now: t0 + 2000,
    });
    expect(otherNs.allowed).toBe(true);

    // Window resets after 60s
    const afterReset = checkHttpRateLimit({
      namespace: "auth",
      key: "203.0.113.5",
      maxRequests: 2,
      windowMs: 60_000,
      now: t0 + 60_001,
    });
    expect(afterReset.allowed).toBe(true);
    expect(afterReset.remaining).toBe(1);
  });

  it("ignores untrusted forwarded values and accepts only a sanitized trusted-proxy IP", () => {
    const req = new Request("http://localhost:3000/api/auth/sign-in", {
      headers: { "x-forwarded-for": "198.51.100.42, 10.0.0.1" },
    });
    vi.stubEnv("TRUST_PROXY", "false");
    expect(getClientIp(req)).toBe("direct");
    vi.stubEnv("TRUST_PROXY", "true");
    expect(getClientIp(req)).toBe("unknown");
    expect(getClientIp(new Request("http://localhost", { headers: { "x-real-ip": "198.51.100.42" } }))).toBe("198.51.100.42");
    expect(getClientIp(new Request("http://localhost", { headers: { "x-real-ip": "spoof, 127.0.0.1" } }))).toBe("unknown");

    const decision = {
      allowed: false,
      limit: 10,
      remaining: 0,
      resetAt: 1_750_000_060_000,
      retryAfterSeconds: 45,
    };
    const res = rateLimitExceededResponse(decision);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("45");
    expect(res.headers.get("x-ratelimit-limit")).toBe("10");
  });
  it("fails closed at capacity without resetting existing clients and recovers after expiry", () => {
    const now = Date.now();
    for (let i = 0; i < MAX_TRACKED_BUCKETS; i++) checkHttpRateLimit({ namespace: "cap", key: String(i), maxRequests: 2, windowMs: 1000, now });
    expect(checkHttpRateLimit({ namespace: "cap", key: "new", maxRequests: 2, windowMs: 1000, now }).allowed).toBe(false);
    expect(checkHttpRateLimit({ namespace: "cap", key: "0", maxRequests: 2, windowMs: 1000, now }).remaining).toBe(0);
    expect(checkHttpRateLimit({ namespace: "cap", key: "new", maxRequests: 2, windowMs: 1000, now: now + 1001 }).allowed).toBe(true);
  });
});
