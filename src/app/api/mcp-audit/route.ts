import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { listRecentAuditLogs } from "@/lib/mcp/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const logs = await listRecentAuditLogs(session.user.id, 50);
  return Response.json({ logs });
}
