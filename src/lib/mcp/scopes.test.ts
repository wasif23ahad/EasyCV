import { describe, expect, it } from "vitest";
import {
  MCP_SCOPES,
  hasRequiredScopes,
  isMcpScope,
  missingScopes,
  parseMcpScopes,
} from "@/lib/mcp/scopes";

describe("MCP scopes", () => {
  it("defines the nine v1 scopes", () => {
    expect(MCP_SCOPES).toEqual([
      "master:read",
      "master:write",
      "versions:read",
      "versions:write",
      "cover_letters:read",
      "cover_letters:write",
      "jobs:read",
      "jobs:write",
      "pdf:read",
    ]);
  });

  it("recognizes valid scopes and rejects unknown ones", () => {
    expect(isMcpScope("master:read")).toBe(true);
    expect(isMcpScope("master:admin")).toBe(false);
    expect(isMcpScope("")).toBe(false);
  });

  it("parses scope lists, dropping invalid values and duplicates", () => {
    expect(parseMcpScopes(["master:read", "versions:read", "master:read"])).toEqual([
      "master:read",
      "versions:read",
    ]);
    expect(parseMcpScopes(["nonsense", 42, null])).toEqual([]);
    expect(parseMcpScopes("not-an-array")).toEqual([]);
    // Order is deterministic (registry order), not input order.
    expect(parseMcpScopes(["versions:write", "master:read"])).toEqual([
      "master:read",
      "versions:write",
    ]);
  });

  it("checks required scopes", () => {
    expect(hasRequiredScopes(["master:read"], ["master:read"])).toBe(true);
    expect(hasRequiredScopes([], [])).toBe(true);
    expect(hasRequiredScopes(["master:read"], ["master:write"])).toBe(false);
    expect(hasRequiredScopes(["master:read"], ["master:read", "pdf:read"])).toBe(false);
  });

  it("lists missing scopes", () => {
    expect(missingScopes(["master:read"], ["master:read"])).toEqual([]);
    expect(missingScopes(["master:read"], ["pdf:read", "jobs:read"])).toEqual([
      "pdf:read",
      "jobs:read",
    ]);
  });
});
