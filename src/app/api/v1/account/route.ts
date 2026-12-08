import { withRequestLimits } from "@/lib/security/request";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { deleteUserAccount } from "@/lib/mcp/queries";
import {
  checkHttpRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DELETE_WINDOW_MS = 60_000;
const DELETE_MAX_REQUESTS = 5;

const deleteAccountSchema = z.object({
  confirmation: z.literal("DELETE MY ACCOUNT"),
});

async function DELETEHandler(request: Request) {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rateLimit = checkHttpRateLimit({
    namespace: "account-delete",
    key: session.user.id,
    maxRequests: DELETE_MAX_REQUESTS,
    windowMs: DELETE_WINDOW_MS,
  });
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(
      rateLimit,
      "Too many account deletion attempts. Please wait a moment.",
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400 },
    );
  }

  const parsed = deleteAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Confirmation required.",
        message: 'Type "DELETE MY ACCOUNT" to confirm permanent deletion.',
      },
      { status: 400 },
    );
  }

  // Best-effort sign-out first to revoke session cookies cleanly
  try {
    await auth.api.signOut({ headers: requestHeaders });
  } catch {
    // User row deletion below cascades session deletion regardless
  }

  const result = await deleteUserAccount(session.user.id);
  if (!result.deleted) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

  const response = NextResponse.json(
    {
      deleted: true,
      removedCachedPdfs: result.removedCachedPdfs,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
  response.cookies.delete("better-auth.session_token");
  response.cookies.delete("__Secure-better-auth.session_token");
  return response;
}

export const DELETE = withRequestLimits(DELETEHandler);
