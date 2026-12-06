import { authenticateMcpRequest, getMcpHttpHandler } from "@/lib/mcp/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handler = getMcpHttpHandler();

/**
 * `POST /mcp` — the EasyCV MCP endpoint (Streamable HTTP, stateless).
 *
 * Every request carries `Authorization: Bearer <token>`; the gate resolves it
 * to an account + scopes and the SDK builds a scoped server instance for the
 * single exchange. 2025-era clients are served by the SDK's stateless legacy
 * fallback, 2026-07-28 clients by the modern path.
 */
export async function POST(request: Request): Promise<Response> {
  const auth = await authenticateMcpRequest(request);
  if (auth instanceof Response) {
    return auth;
  }
  return handler.fetch(request, { authInfo: auth });
}

export async function GET(): Promise<Response> {
  return new Response(
    JSON.stringify({
      error: "method_not_allowed",
      message: "POST JSON-RPC messages to /mcp. Server-initiated streams are not offered.",
    }),
    {
      status: 405,
      headers: { "Content-Type": "application/json", Allow: "POST" },
    },
  );
}

export async function DELETE(): Promise<Response> {
  return GET();
}
