/**
 * MCP bearer-token generation and hashing.
 *
 * Tokens are `ecv_` followed by 32 random bytes (base64url). Only the SHA-256
 * hash and a short display prefix are ever persisted; the full token is shown
 * to the user exactly once at creation time and must never be logged or put
 * in a URL.
 */

import { createHash, randomBytes } from "node:crypto";

export const MCP_TOKEN_PREFIX = "ecv_";

/** Length of the stored display prefix (`ecv_` + 8 chars). */
export const MCP_TOKEN_DISPLAY_PREFIX_LENGTH = MCP_TOKEN_PREFIX.length + 8;

export interface GeneratedMcpToken {
  /** Full bearer token. Returned once, never stored in plaintext. */
  token: string;
  /** Short prefix stored for display (e.g. `ecv_Ab12Cd34`). */
  tokenPrefix: string;
  /** SHA-256 hex digest of the full token. */
  tokenHash: string;
}

export function generateMcpToken(): GeneratedMcpToken {
  const token = `${MCP_TOKEN_PREFIX}${randomBytes(32).toString("base64url")}`;
  return {
    token,
    tokenPrefix: token.slice(0, MCP_TOKEN_DISPLAY_PREFIX_LENGTH),
    tokenHash: hashMcpToken(token),
  };
}

export function hashMcpToken(token: string): string {
  return createHash("sha256").update(token.trim(), "utf8").digest("hex");
}

/** Extract the bearer token from an `Authorization` header value. */
export function extractBearerToken(
  authHeader: string | null | undefined,
): string | null {
  if (!authHeader) {
    return null;
  }
  const match = /^Bearer\s+(\S+)\s*$/i.exec(authHeader);
  return match?.[1] ?? null;
}
