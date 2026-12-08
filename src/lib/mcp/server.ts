import { checkHttpRateLimit, getClientIp, rateLimitExceededResponse } from "@/lib/security/rate-limit";
import { ServiceError } from "@/lib/security/request";
/**
 * MCP server assembly and HTTP endpoint glue.
 *
 * The official SDK (`@modelcontextprotocol/server`, v2, spec 2026-07-28) owns
 * the protocol: `createMcpHandler` builds a fresh `McpServer` per request from
 * the factory below and also serves 2025-era clients through its stateless
 * legacy fallback. This module owns only EasyCV concerns:
 *
 * - bearer-token authentication against the `mcp_token` table (SHA-256 lookup,
 *   revocation, expiry) and the `WWW-Authenticate` challenge on 401
 * - in-memory rate limiting per token
 * - per-token scope filtering of the tool registry (a token only ever gets
 *   `McpServer` instances whose registered tools it can use)
 * - audit rows for every executed tool call
 *
 * Tokens never appear in URLs or log lines.
 */

import {
  createMcpHandler,
  McpServer,
  type AuthInfo,
  type ContentBlock,
  type McpHttpHandler,
  type McpRequestContext,
} from "@modelcontextprotocol/server";
import { z } from "zod";
import { writeMcpAuditLog } from "@/lib/mcp/audit";
import { checkRateLimit } from "@/lib/mcp/rate-limit";
import { listToolsForScopes, type McpToolContext, type McpToolOutcome } from "@/lib/mcp/tools";
import { extractBearerToken, hashMcpToken } from "@/lib/mcp/tokens";
import { hasRequiredScopes } from "@/lib/mcp/scopes";
import { findMcpTokenByHash, touchMcpTokenLastUsed } from "@/lib/mcp/queries";
import { getServerEnv } from "@/lib/env";

const SERVER_INFO = { name: "easycv", version: "0.1.0", title: "EasyCV" } as const;

const SERVER_INSTRUCTIONS =
  "EasyCV stores the user's Master CV and saves tailored CV versions. " +
  "Start with get_cv_policy, then follow each tool description. EasyCV has " +
  "no AI of its own: you are the intelligence working on the user's behalf.";

interface McpAuthExtras {
  [key: string]: unknown;
  userId: string;
  tokenId: string;
  tokenName: string;
}

function authInfoFromToken(token: string, record: NonNullable<Awaited<ReturnType<typeof findMcpTokenByHash>>>): AuthInfo {
  const extra: McpAuthExtras = {
    userId: record.userId,
    tokenId: record.id,
    tokenName: record.name,
  };
  return {
    token,
    clientId: `ecv-token:${record.id}`,
    scopes: [...record.scopes],
    ...(record.expiresAt ? { expiresAt: Math.floor(record.expiresAt.getTime() / 1000) } : {}),
    extra,
  };
}

function extrasFromAuthInfo(authInfo: AuthInfo): McpAuthExtras | null {
  const extra = authInfo.extra as Partial<McpAuthExtras> | undefined;
  if (!extra?.userId || !extra?.tokenId || typeof extra.tokenName !== "string") {
    return null;
  }
  return { userId: extra.userId, tokenId: extra.tokenId, tokenName: extra.tokenName };
}

// ---------------------------------------------------------------------------
// Authentication gate
// ---------------------------------------------------------------------------

const UNAUTHORIZED_BODY = JSON.stringify({
  error: "unauthorized",
  message: "Provide a valid EasyCV MCP token via the Authorization header.",
});

function unauthorizedResponse(): Response {
  return new Response(UNAUTHORIZED_BODY, {
    status: 401,
    headers: {
      "Content-Type": "application/json",
      "WWW-Authenticate": 'Bearer realm="easycv-mcp"',
      "Cache-Control": "no-store",
    },
  });
}

/**
 * Authenticate one MCP HTTP request: bearer token → SHA-256 → token row,
 * then rate-limit per token hash. Returns the ready-to-pass `AuthInfo`, or a
 * ready-to-return 401/429 `Response`.
 */
export async function authenticateMcpRequest(
  request: Request,
): Promise<AuthInfo | Response> {
  const ipLimit = checkHttpRateLimit({ namespace: "mcp-auth", key: getClientIp(request), maxRequests: 240, windowMs: 60_000 });
  if (!ipLimit.allowed) return rateLimitExceededResponse(ipLimit);
  const bearerToken = extractBearerToken(request.headers.get("authorization"));
  if (!bearerToken) {
    return unauthorizedResponse();
  }

  const tokenHash = hashMcpToken(bearerToken);
  const record = await findMcpTokenByHash(tokenHash);
  if (!record) {
    return unauthorizedResponse();
  }
  if (record.expiresAt && record.expiresAt.getTime() <= Date.now()) {
    return unauthorizedResponse();
  }


  const decision = checkRateLimit(tokenHash);
  if (!decision.allowed) {
    return new Response(
      JSON.stringify({
        error: "rate_limited",
        message: "Too many MCP requests; slow down.",
      }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(decision.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  return authInfoFromToken(bearerToken, record);
}

// ---------------------------------------------------------------------------
// Per-request server factory
// ---------------------------------------------------------------------------

function toolContextFor(authInfo: AuthInfo): { context: McpToolContext; extras: McpAuthExtras } | null {
  const extras = extrasFromAuthInfo(authInfo);
  if (!extras) {
    return null;
  }
  return {
    context: {
      userId: extras.userId,
      tokenId: extras.tokenId,
      tokenName: extras.tokenName,
      scopes: authInfo.scopes,
      appUrl: getServerEnv().NEXT_PUBLIC_APP_URL.replace(/\/+$/, ""),
    },
    extras,
  };
}

function outcomeToToolResult(outcome: McpToolOutcome): {
  content: ContentBlock[];
  isError?: boolean;
  structuredContent?: Record<string, unknown>;
} {
  const content: ContentBlock[] = [{ type: "text", text: outcome.text }];
  return {
    content,
    ...(outcome.isError ? { isError: true } : {}),
    ...(outcome.structured ? { structuredContent: outcome.structured } : {}),
  };
}

async function buildMcpServerForAuthInfo(authInfo: AuthInfo): Promise<McpServer> {
  const resolved = toolContextFor(authInfo);
  if (!resolved) {
    throw new Error("MCP auth info is missing EasyCV account context.");
  }
  const { context } = resolved;
  const server = new McpServer(SERVER_INFO, { instructions: SERVER_INSTRUCTIONS });

  for (const tool of listToolsForScopes(authInfo.scopes)) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.argsSchema,
        annotations: tool.annotations,
      },
      async (args) => {
        const startedAt = Date.now();
        try {
          const outcome = await tool.handler(context, args);
          if (context.tokenId) {
            void touchMcpTokenLastUsed(context.tokenId);
          }
          await writeMcpAuditLog({
            userId: context.userId,
            mcpTokenId: context.tokenId,
            toolName: tool.name,
            status: outcome.isError ? "error" : "ok",
            summary: outcome.text.split("\n")[0] ?? null,
            durationMs: Date.now() - startedAt,
          });
          return outcomeToToolResult(outcome);
        } catch (error) {
          const message =
            error instanceof ServiceError ? error.message : "Unexpected server error. Please retry.";
          console.error(`[mcp] tool ${tool.name} failed:`, message);
          await writeMcpAuditLog({
            userId: context.userId,
            mcpTokenId: context.tokenId,
            toolName: tool.name,
            status: "error",
            summary: `Server error: ${message}`,
            durationMs: Date.now() - startedAt,
          });
          return {
            structuredContent: { error: error instanceof ServiceError ? error.code : "internal_error", status: error instanceof ServiceError ? error.status : 500, ...(error instanceof ServiceError ? error.details : {}) },
            content: [
              {
                type: "text",
                text: `The ${tool.name} tool failed with a server error: ${message}. Fix the cause and try again.`,
              },
            ],
            isError: true,
          };
        }
      },
    );
  }

  return server;
}

// ---------------------------------------------------------------------------
// Resources and prompts
// ---------------------------------------------------------------------------

function registerPolicyResource(server: McpServer): void {
  server.registerResource(
    "cv-writing-policy",
    "easycv://policies/cv-writing",
    {
      title: "EasyCV CV-writing policy",
      description:
        "EasyCV's versioned CV-writing policy and scoring rubric as markdown.",
      mimeType: "text/markdown",
    },
    async (uri) => {
      // Lazy import keeps resource reading on the same code path tools use.
      const { renderPolicyMarkdown } = await import("@/lib/cv/policy");
      return {
        contents: [{ uri: uri.href, mimeType: "text/markdown", text: renderPolicyMarkdown() }],
      };
    },
  );
}

function registerTailorPrompt(server: McpServer): void {
  server.registerPrompt(
    "tailor-cv",
    {
      title: "Tailor the Master CV to a job",
      description:
        "Guides the AI through EasyCV's tailor flow: read the policy, read the " +
        "Master CV, analyze the job description, draft a tailored version, and " +
        "save it with create_cv_version.",
      argsSchema: z.object({
        jobDescription: z
          .string()
          .min(1)
          .describe("The full job description text to tailor the CV against."),
      }),
    },
    ({ jobDescription }) => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: [
              "Tailor my Master CV for the following job using the EasyCV tools.",
              "Steps:",
              "1. get_cv_policy — read the policy and rubric first.",
              "2. get_master_cv — read my Master CV (the only source of facts).",
              "3. analyze_job_description — extract the keywords for this job.",
              "4. Draft the tailored CV following the policy: keep sourceEntryId on",
              "   every entry, never change employer names or dates, never invent",
              "   numbers, and reorder/trim toward this job.",
              "5. score_cv on your draft, improve the weak rubric dimensions,",
              "   then save it with create_cv_version (include jobDescription).",
              "6. Give me the full tailored CV text and the editorUrl.",
              "",
              "Job description:",
              jobDescription,
            ].join("\n"),
          },
        },
      ],
    }),
  );
}

// ---------------------------------------------------------------------------
// HTTP handler singleton
// ---------------------------------------------------------------------------

type GlobalMcpState = { easycvMcpHttpHandler?: McpHttpHandler };

const globalMcp = globalThis as unknown as GlobalMcpState;

/**
 * The process-wide MCP HTTP handler. `createMcpHandler` builds a fresh
 * `McpServer` per request from the factory, so the singleton holds no
 * per-token state — scoping happens inside the factory from `authInfo`.
 */
export function getMcpHttpHandler(): McpHttpHandler {
  if (!globalMcp.easycvMcpHttpHandler) {
    const factory = async (ctx: McpRequestContext): Promise<McpServer> => {
      if (!ctx.authInfo) {
        // The route always authenticates before calling the handler; this
        // guards direct use of the handler without the gate.
        throw new Error("MCP requests must be authenticated.");
      }
      const server = await buildMcpServerForAuthInfo(ctx.authInfo);
      registerPolicyResource(server);
      registerTailorPrompt(server);
      return server;
    };

    globalMcp.easycvMcpHttpHandler = createMcpHandler(factory, {
      onerror: (error) => {
        console.error("[mcp] handler error:", error.message);
      },
    });
  }
  return globalMcp.easycvMcpHttpHandler;
}

/** Mark a token as recently used (best-effort, after a successful call). */
export async function markTokenUsed(tokenId: string): Promise<void> {
  await touchMcpTokenLastUsed(tokenId);
}

export { hasRequiredScopes };
