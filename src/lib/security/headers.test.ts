import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy, buildSecurityHeaders } from "./headers";

describe("CSP and security headers", () => {
  it("builds strict self-hosted CSP without external font or AI origins in production", () => {
    const prodCsp = buildContentSecurityPolicy({ isProduction: true });
    expect(prodCsp).toContain("default-src 'self'");
    expect(prodCsp).toContain("font-src 'self' data:");
    expect(prodCsp).toContain("frame-ancestors 'none'");
    expect(prodCsp).not.toContain("unsafe-eval");
    expect(prodCsp.split("; ").find((s) => s.startsWith("script-src"))).not.toContain("unsafe-inline");
    const nonceScript = buildContentSecurityPolicy({ isProduction: true, nonce: "fixture-nonce" }).split("; ").find((s) => s.startsWith("script-src"));
    expect(nonceScript).toBe("script-src 'self' 'nonce-fixture-nonce'");
    expect(prodCsp).not.toContain("fonts.googleapis.com");

    const devCsp = buildContentSecurityPolicy({ isProduction: false });
    expect(devCsp).toContain("'unsafe-eval'");
  });

  it("includes HSTS in production and standard anti-clickjacking / nosniff headers everywhere", () => {
    const prodHeaders = buildSecurityHeaders({ isProduction: true });
    const names = prodHeaders.map((h) => h.key);
    expect(names).toContain("Content-Security-Policy");
    expect(names).toContain("X-Content-Type-Options");
    expect(names).toContain("X-Frame-Options");
    expect(names).toContain("Referrer-Policy");
    expect(names).toContain("Permissions-Policy");
    expect(names).toContain("Strict-Transport-Security");

    const devHeaders = buildSecurityHeaders({ isProduction: false });
    expect(devHeaders.map((h) => h.key)).not.toContain(
      "Strict-Transport-Security",
    );
  });
});
