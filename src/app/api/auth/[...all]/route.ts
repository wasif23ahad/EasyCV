import { withRequestLimits } from "@/lib/security/request";
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import {
  checkHttpRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";

const handlers = toNextJsHandler(auth.handler);

export const GET = handlers.GET;

async function POSTHandler(request: Request): Promise<Response> {
  const decision = checkHttpRateLimit({
    namespace: "auth",
    key: getClientIp(request),
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!decision.allowed) {
    return rateLimitExceededResponse(
      decision,
      "Too many authentication attempts. Please wait before trying again.",
    );
  }
  return handlers.POST(request);
}

export const POST = withRequestLimits(POSTHandler);
