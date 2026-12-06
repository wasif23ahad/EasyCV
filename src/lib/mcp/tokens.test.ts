import { describe, expect, it } from "vitest";
import {
  MCP_TOKEN_PREFIX,
  extractBearerToken,
  generateMcpToken,
  hashMcpToken,
} from "@/lib/mcp/tokens";

describe("MCP tokens", () => {
  it("generates ecv_-prefixed tokens with a display prefix and hash", () => {
    const generated = generateMcpToken();
    expect(generated.token.startsWith(`${MCP_TOKEN_PREFIX}`)).toBe(true);
    expect(generated.token.length).toBeGreaterThan(MCP_TOKEN_PREFIX.length + 40);
    expect(generated.tokenPrefix).toBe(generated.token.slice(0, 12));
    expect(generated.tokenPrefix).not.toBe(generated.token);
    expect(generated.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("generates unique tokens", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      seen.add(generateMcpToken().token);
    }
    expect(seen.size).toBe(20);
  });

  it("hashes deterministically and never stores the plaintext", () => {
    const { token } = generateMcpToken();
    const hash = hashMcpToken(token);
    expect(hashMcpToken(token)).toBe(hash);
    expect(hashMcpToken(` ${token} `)).toBe(hash);
    expect(hash.includes(token.slice(10, 30))).toBe(false);
  });

  it("extracts bearer tokens from Authorization headers", () => {
    expect(extractBearerToken("Bearer ecv_abc")).toBe("ecv_abc");
    expect(extractBearerToken("bearer ecv_abc")).toBe("ecv_abc");
    expect(extractBearerToken("Bearer  ecv_spaced ")).toBe("ecv_spaced");
    expect(extractBearerToken("Basic xyz")).toBeNull();
    expect(extractBearerToken(null)).toBeNull();
    expect(extractBearerToken(undefined)).toBeNull();
    expect(extractBearerToken("")).toBeNull();
  });
});
