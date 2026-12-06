import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getServerEnv } from "@/lib/env";
import { listMcpTokens, listRecentAuditLogs } from "@/lib/mcp/queries";
import { McpSettingsClient } from "@/components/mcp/mcp-settings-client";

export const dynamic = "force-dynamic";

export default async function McpSettingsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  const env = getServerEnv();
  const [tokens, logs] = await Promise.all([
    listMcpTokens(session.user.id),
    listRecentAuditLogs(session.user.id, 50),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          MCP Server &amp; Access Tokens
        </h1>
        <p className="text-sm text-muted-foreground">
          Bring your own AI client to read your Master CV, score against job
          descriptions, and save policy-checked CV versions. EasyCV never runs
          its own LLM.
        </p>
      </div>

      <McpSettingsClient
        appUrl={env.NEXT_PUBLIC_APP_URL}
        initialTokens={tokens}
        initialLogs={logs}
      />
    </div>
  );
}
