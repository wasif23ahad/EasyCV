import { withRequestLimits } from "@/lib/security/request";
import { headers } from "next/headers";
import { existsSync, readFileSync } from "node:fs";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { pdfRender } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/pdf/[cacheKey]` — download a rendered PDF.
 *
 * Session-protected: the user's browser holds the session, so MCP tool
 * results can safely contain this URL (no token ever goes in a URL).
 */
async function GETHandler(
  _request: Request,
  { params }: { params: Promise<{ cacheKey: string }> },
): Promise<Response> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { cacheKey } = await params;
  const [row] = await db
    .select()
    .from(pdfRender)
    .where(
      and(eq(pdfRender.cacheKey, cacheKey), eq(pdfRender.userId, session.user.id)),
    )
    .limit(1);

  if (!row) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  const storagePath = row.storagePath;
  if (!existsSync(storagePath)) {
    return Response.json({ error: "expired" }, { status: 404 });
  }

  const bytes = readFileSync(storagePath);
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="easycv.pdf"',
      "Cache-Control": "private, max-age=3600",
    },
  });
}

export const GET = withRequestLimits(GETHandler);
