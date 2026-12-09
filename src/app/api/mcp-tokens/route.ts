import { withRequestLimits } from "@/lib/security/request";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { createMcpToken, listMcpTokens, revokeMcpToken } from "@/lib/mcp/queries";
import { parseMcpScopes, MCP_SCOPES } from "@/lib/mcp/scopes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createTokenSchema = z.object({
  name: z.string().trim().min(1).max(80),
  scopes: z.array(z.string()).min(1),
  expiresInDays: z.number().int().min(1).max(365).optional(),
});

async function requireSessionUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

async function GETHandler(): Promise<Response> {
  const userId = await requireSessionUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const tokens = await listMcpTokens(userId);
  return Response.json({ tokens });
}

async function POSTHandler(request: Request): Promise<Response> {
  const sessionUserId = await requireSessionUserId();
  if (!sessionUserId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = createTokenSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_input", issues: parsed.error.issues },
      { status: 422 },
    );
  }

  const scopes = parseMcpScopes(parsed.data.scopes);
  if (scopes.length === 0) {
    return Response.json(
      {
        error: "invalid_input",
        message: `Scopes must be a non-empty subset of: ${MCP_SCOPES.join(", ")}`,
      },
      { status: 400 },
    );
  }

  const expiresAt = parsed.data.expiresInDays
    ? new Date(Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000)
    : null;

  const created = await createMcpToken({
    userId: sessionUserId,
    name: parsed.data.name,
    scopes,
    expiresAt,
  });

  // The full token is returned exactly once and never stored in plaintext.
  return Response.json(
    {
      token: created.token,
      record: {
        id: created.id,
        name: created.name,
        tokenPrefix: created.tokenPrefix,
        scopes: created.scopes,
        expiresAt: created.expiresAt?.toISOString() ?? null,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 },
  );
}

async function DELETEHandler(request: Request): Promise<Response> {
  const userId = await requireSessionUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const tokenId = new URL(request.url).searchParams.get("id");
  if (!tokenId) {
    return Response.json({ error: "missing_id" }, { status: 400 });
  }
  if (!z.uuid().safeParse(tokenId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }
  const revoked = await revokeMcpToken(userId, tokenId);
  if (!revoked) {
    return Response.json({ error: "not_found_or_revoked" }, { status: 404 });
  }
  return Response.json({ revoked: true });
}

export const GET = withRequestLimits(GETHandler);
export const POST = withRequestLimits(POSTHandler);
export const DELETE = withRequestLimits(DELETEHandler);
