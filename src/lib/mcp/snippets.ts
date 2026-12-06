/**
 * Client configuration snippet builders for connecting external MCP clients
 * to EasyCV. Never embeds a persisted token; uses a clear placeholder unless
 * the caller explicitly passes a freshly created one-time token in memory.
 */

export interface McpClientSnippet {
  id: string;
  label: string;
  transport: "http" | "stdio";
  description: string;
  language: "json" | "bash";
  code: string;
}

export const MCP_TOKEN_PLACEHOLDER = "<YOUR_EASYCV_TOKEN>";

export function buildMcpClientSnippets(
  appUrl: string,
  token: string = MCP_TOKEN_PLACEHOLDER,
): McpClientSnippet[] {
  const normalizedUrl = appUrl.replace(/\/+$/, "");
  const mcpUrl = `${normalizedUrl}/mcp`;
  const effectiveToken = token.trim() || MCP_TOKEN_PLACEHOLDER;

  const zcodeConfig = JSON.stringify(
    {
      mcpServers: {
        easycv: {
          type: "http",
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${effectiveToken}`,
          },
        },
      },
    },
    null,
    2,
  );

  const claudeDesktopConfig = JSON.stringify(
    {
      mcpServers: {
        easycv: {
          command: "npx",
          args: ["-y", "easycv-mcp"],
          env: {
            EASYCV_URL: normalizedUrl,
            EASYCV_API_KEY: effectiveToken,
          },
        },
      },
    },
    null,
    2,
  );

  const cursorConfig = JSON.stringify(
    {
      mcpServers: {
        easycv: {
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${effectiveToken}`,
          },
        },
      },
    },
    null,
    2,
  );

  const curlCheck = [
    `curl -sS -X POST "${mcpUrl}" \\`,
    `  -H "Authorization: Bearer ${effectiveToken}" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -H "Accept: application/json, text/event-stream" \\`,
    `  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`,
  ].join("\n");

  return [
    {
      id: "zcode-http",
      label: "ZCode / Streamable HTTP",
      transport: "http",
      description:
        "Add EasyCV in ZCode (Settings -> MCP -> type http) or any Streamable HTTP MCP client.",
      language: "json",
      code: zcodeConfig,
    },
    {
      id: "claude-desktop-stdio",
      label: "Claude Desktop (stdio bridge)",
      transport: "stdio",
      description:
        "Paste into claude_desktop_config.json to connect stdio-only clients via the easycv-mcp bridge.",
      language: "json",
      code: claudeDesktopConfig,
    },
    {
      id: "cursor-vscode",
      label: "Cursor / VS Code",
      transport: "http",
      description:
        "Paste into .cursor/mcp.json or your editor's MCP server configuration.",
      language: "json",
      code: cursorConfig,
    },
    {
      id: "curl-verify",
      label: "Verify with curl",
      transport: "http",
      description:
        "Check that your token authenticates and lists only its granted scopes.",
      language: "bash",
      code: curlCheck,
    },
  ];
}
