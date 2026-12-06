import { beforeEach, describe, expect, it } from "vitest";
import {
  checkHttpRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  resetHttpRateLimits,
} from "./rate-limit";

describe("shared HTTP rate limiter", () => {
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

  it("extracts first x-forwarded-for IP and builds standard 429 response headers", () => {
    const req = new Request("http://localhost:3000/api/auth/sign-in", {
      headers: { "x-forwarded-for": "198.51.100.42, 10.0.0.1" },
    });
    expect(getClientIp(req)).toBe("198.51.100.42");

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
});
