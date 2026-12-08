/**
 * Protocol-level tests for the MCP endpoint wiring.
 *
 * These drive the real SDK handler (`createMcpHandler`) over Web `Request`s
 * with the database-backed token lookup mocked, so the full path is covered
 * without PostgreSQL: bearer gate → rate limit → per-request scoped server →
 * tool execution → audit row.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const queryMocks = vi.hoisted(() => ({
  findMcpTokenByHash: vi.fn(),
  touchMcpTokenLastUsed: vi.fn(),
  getAccountSummary: vi.fn(),
  getUserName: vi.fn(),
}));

vi.mock("@/lib/mcp/queries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/mcp/queries")>();
  return {
    ...actual,
    ...queryMocks,
  };
});

const auditMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/mcp/audit", () => ({
  writeMcpAuditLog: auditMock,
  truncateSummary: (summary: string | null | undefined) => summary,
}));

import {
  MCP_RATE_LIMIT_MAX,
  checkRateLimit,
  resetRateLimits,
} from "@/lib/mcp/rate-limit";
import {
  authenticateMcpRequest,
  getMcpHttpHandler,
} from "@/lib/mcp/server";
import { generateMcpToken, hashMcpToken } from "@/lib/mcp/tokens";
import { resetHttpRateLimits } from "@/lib/security/rate-limit";

const TOKEN = generateMcpToken().token;

function tokenRecord(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    userId: "user-1",
    name: "Test token",
    tokenPrefix: "ecv_testtest",
    tokenHash: hashMcpToken(TOKEN),
    scopes: ["master:read", "versions:read", "versions:write", "pdf:read"],
    lastUsedAt: null,
    expiresAt: null,
    revokedAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}

function rpc(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost:3000/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function call(body: unknown, token: string | null = TOKEN): Promise<Response> {
  const request = rpc(body, token ? { Authorization: `Bearer ${token}` } : {});
  const auth = await authenticateMcpRequest(request);
  if (auth instanceof Response) {
    return auth;
  }
  return getMcpHttpHandler().fetch(request, { authInfo: auth });
}

/**
 * Decode a handler response: a single JSON body, or an SSE stream whose
 * `data:` frames carry the JSON-RPC message.
 */
async function json<T>(response: Response): Promise<T> {
  const text = await response.text();
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("text/event-stream")) {
    const frames = text
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter((frame) => frame.length > 0);
    const last = frames[frames.length - 1];
    if (!last) {
      throw new Error(`SSE response carried no data frames:\n${text}`);
    }
    return JSON.parse(last) as T;
  }
  return JSON.parse(text) as T;
}

beforeEach(() => {
  vi.clearAllMocks();
  resetRateLimits();
  resetHttpRateLimits();
  queryMocks.findMcpTokenByHash.mockResolvedValue(tokenRecord());
  queryMocks.getAccountSummary.mockResolvedValue({
    hasMasterCv: true,
    cvVersionCount: 2,
    coverLetterCount: 0,
    jobCount: 1,
  });
  queryMocks.getUserName.mockResolvedValue("Test User");
  queryMocks.touchMcpTokenLastUsed.mockResolvedValue(undefined);
});

describe("MCP bearer gate", () => {
  it("answers 401 with a WWW-Authenticate challenge without a token", async () => {
    const response = await call({ jsonrpc: "2.0", id: 1, method: "ping" }, null);
    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toContain("Bearer");
    expect(await response.text()).not.toContain(TOKEN);
  });

  it("answers 401 for an unknown token", async () => {
    queryMocks.findMcpTokenByHash.mockResolvedValue(null);
    const response = await call({ jsonrpc: "2.0", id: 1, method: "ping" }, "ecv_unknown");
    expect(response.status).toBe(401);
  });

  it("answers 401 for an expired token", async () => {
    queryMocks.findMcpTokenByHash.mockResolvedValue(
      tokenRecord({ expiresAt: new Date(Date.now() - 1000) }),
    );
    const response = await call({ jsonrpc: "2.0", id: 1, method: "ping" });
    expect(response.status).toBe(401);
  });

  it("answers 429 with Retry-After past the rate limit", async () => {
    for (let i = 0; i < MCP_RATE_LIMIT_MAX; i += 1) {
      checkRateLimit(hashMcpToken(TOKEN));
    }
    const response = await call({ jsonrpc: "2.0", id: 1, method: "ping" });
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThanOrEqual(1);
    expect(queryMocks.findMcpTokenByHash).toHaveBeenCalledTimes(1);
  });
  it("throttles invalid tokens by IP before lookup without allocating token buckets", async () => {
    queryMocks.findMcpTokenByHash.mockResolvedValue(null);
    for (let i = 0; i < 240; i++) await call({ jsonrpc: "2.0", id: i, method: "ping" }, `invalid-${i}`);
    expect((await call({ jsonrpc: "2.0", id: 241, method: "ping" }, "another-invalid")).status).toBe(429);
    expect(queryMocks.findMcpTokenByHash).toHaveBeenCalledTimes(240);
    const state = globalThis as typeof globalThis & { easycvMcpRateLimitBuckets?: Map<string, unknown> };
    expect(state.easycvMcpRateLimitBuckets?.size ?? 0).toBe(0);
  });
});

describe("MCP protocol over the SDK handler", () => {
  it("negotiates a protocol version on initialize and advertises the server", async () => {
    const response = await call({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-11-25",
        capabilities: {},
        clientInfo: { name: "test-client", version: "1.0.0" },
      },
    });
    expect(response.status).toBe(200);
    const result = await json<{ result: { serverInfo: { name: string }; protocolVersion: string } }>(response);
    expect(result.result.serverInfo.name).toBe("easycv");
    expect(typeof result.result.protocolVersion).toBe("string");
  });

  it("returns only the tools the token's scopes allow", async () => {
    const response = await call({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    const result = await json<{
      result: { tools: { name: string; inputSchema: { type: string } }[] };
    }>(response);
    const names = result.result.tools.map((tool) => tool.name);
    expect(names).toEqual([
      "get_account",
      "get_cv_policy",
      "get_master_cv",
      "analyze_job_description",
      "score_cv",
      "validate_cv",
      "list_cv_versions",
      "get_cv_version",
      "create_cv_version",
      "update_cv_version",
      "render_cv_pdf",
      "render_cover_letter_pdf",
    ]);
    expect(result.result.tools.every((tool) => tool.inputSchema.type === "object")).toBe(true);
  });

  it("runs a tool and writes an audit row", async () => {
    const response = await call({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "get_account", arguments: {} },
    });
    const result = await json<{
      result: { content: { type: string; text: string }[]; structuredContent: { scopes: string[] } };
    }>(response);
    expect(result.result.content[0]?.text).toContain("Test User");
    expect(result.result.structuredContent.scopes).toContain("versions:write");
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "user-1", toolName: "get_account", status: "ok" }),
    );
  });

  it("rejects a call to a tool the token cannot see", async () => {
    const response = await call({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "upsert_job", arguments: { company: "X", role: "Y" } },
    });
    const result = await json<{ error?: { code: number }; result?: { isError?: boolean } }>(response);
    // Out-of-scope tools are not registered for this token, so the SDK reports them as unknown.
    expect(result.error?.code === -32602 || result.result?.isError === true).toBe(true);
  });

  it("reports invalid tool arguments as a tool execution error", async () => {
    const response = await call({
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "analyze_job_description", arguments: { nope: true } },
    });
    const result = await json<{ result?: { isError?: boolean } }>(response);
    expect(result.result?.isError).toBe(true);
  });

  it("exposes the policy resource and the tailor-cv prompt", async () => {
    const resources = await json<{ result: { resources: { uri: string }[] } }>(
      await call({ jsonrpc: "2.0", id: 6, method: "resources/list" }),
    );
    expect(resources.result.resources.map((r) => r.uri)).toContain("easycv://policies/cv-writing");

    const prompts = await json<{ result: { prompts: { name: string }[] } }>(
      await call({ jsonrpc: "2.0", id: 7, method: "prompts/list" }),
    );
    expect(prompts.result.prompts.map((p) => p.name)).toContain("tailor-cv");
  });

  it("acknowledges notifications without a body and rejects unknown methods", async () => {
    const notification = await call({ jsonrpc: "2.0", method: "notifications/initialized" });
    expect(notification.status).toBe(202);

    const unknown = await call({ jsonrpc: "2.0", id: 8, method: "does/not/exist" });
    const result = await json<{ error: { code: number } }>(unknown);
    expect(result.error.code).toBe(-32601);
  });
});
