/**
 * MCP token scopes.
 *
 * A token grants a set of scopes; every tool declares the scope it requires.
 * Tools with an empty `requiredScopes` list are available to any valid token.
 */

export const MCP_SCOPES = [
  "master:read",
  "master:write",
  "versions:read",
  "versions:write",
  "cover_letters:read",
  "cover_letters:write",
  "jobs:read",
  "jobs:write",
  "pdf:read",
] as const;

export type McpScope = (typeof MCP_SCOPES)[number];

export function isMcpScope(value: string): value is McpScope {
  return (MCP_SCOPES as readonly string[]).includes(value);
}

/** Parse arbitrary input into a deduplicated, valid scope list. */
export function parseMcpScopes(input: unknown): McpScope[] {
  if (!Array.isArray(input)) {
    return [];
  }
  const seen = new Set<string>();
  for (const item of input) {
    if (typeof item === "string" && isMcpScope(item)) {
      seen.add(item);
    }
  }
  return MCP_SCOPES.filter((scope) => seen.has(scope));
}

/** True when the token's scopes cover every required scope. */
export function hasRequiredScopes(
  tokenScopes: readonly string[],
  requiredScopes: readonly string[],
): boolean {
  const held = new Set(tokenScopes);
  return requiredScopes.every((scope) => held.has(scope));
}

/** Human-readable label for a missing-scope error. */
export function missingScopes(
  tokenScopes: readonly string[],
  requiredScopes: readonly string[],
): string[] {
  const held = new Set(tokenScopes);
  return requiredScopes.filter((scope) => !held.has(scope));
}
