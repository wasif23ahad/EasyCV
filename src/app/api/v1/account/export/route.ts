import { withRequestLimits } from "@/lib/security/request";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { exportUserAccountData } from "@/lib/mcp/queries";
import {
  checkHttpRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EXPORT_WINDOW_MS = 60_000;
const EXPORT_MAX_REQUESTS = 10;

async function GETHandler() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rateLimit = checkHttpRateLimit({
    namespace: "account-export",
    key: session.user.id,
    maxRequests: EXPORT_MAX_REQUESTS,
    windowMs: EXPORT_WINDOW_MS,
  });
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(
      rateLimit,
      "Account export rate limit exceeded. Please wait a moment and retry.",
    );
  }

  const payload = await exportUserAccountData(session.user.id);
  if (!payload) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `easycv-account-export-${dateStamp}.json`;

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
      "X-RateLimit-Limit": String(rateLimit.limit),
      "X-RateLimit-Remaining": String(rateLimit.remaining),
    },
  });
}

export const GET = withRequestLimits(GETHandler);
