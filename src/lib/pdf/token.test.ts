import { describe, expect, it } from "vitest";
import {
  RENDER_TOKEN_TTL_MS,
  signRenderToken,
  verifyRenderToken,
} from "./token";

describe("PDF render token signing and verification", () => {
  const secret = "test-easycv-render-secret-at-least-32-chars-long";
  const now = 1_750_000_000_000;

  it("verifies a freshly signed token within the 2-minute TTL", () => {
    const token = signRenderToken("render-123", secret, now);
    expect(verifyRenderToken("render-123", token, secret, now)).toBe(true);
    expect(
      verifyRenderToken(
        "render-123",
        token,
        secret,
        now + RENDER_TOKEN_TTL_MS,
      ),
    ).toBe(true);
  });

  it("rejects an expired token past the 2-minute TTL", () => {
    const token = signRenderToken("render-123", secret, now);
    expect(
      verifyRenderToken(
        "render-123",
        token,
        secret,
        now + RENDER_TOKEN_TTL_MS + 1,
      ),
    ).toBe(false);
  });

  it("rejects tokens signed for a different renderId or secret", () => {
    const token = signRenderToken("render-123", secret, now);
    expect(verifyRenderToken("render-999", token, secret, now)).toBe(false);
    expect(
      verifyRenderToken(
        "render-123",
        token,
        "different-secret-key-at-least-32-chars-long",
        now,
      ),
    ).toBe(false);
  });

  it("rejects tampered signatures and malformed tokens", () => {
    const token = signRenderToken("render-123", secret, now);
    const tampered =
      token.slice(0, -1) + (token.endsWith("a") ? "b" : "a");

    expect(verifyRenderToken("render-123", tampered, secret, now)).toBe(false);
    expect(verifyRenderToken("render-123", "", secret, now)).toBe(false);
    expect(verifyRenderToken("render-123", null, secret, now)).toBe(false);
    expect(verifyRenderToken("render-123", "not-a-token", secret, now)).toBe(
      false,
    );
    expect(verifyRenderToken("render-123", "abc.def", secret, now)).toBe(false);
  });
});
