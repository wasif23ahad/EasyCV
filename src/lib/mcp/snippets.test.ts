import { describe, expect, it } from "vitest";
import {
  MCP_TOKEN_PLACEHOLDER,
  buildMcpClientSnippets,
} from "./snippets";

describe("MCP client configuration snippets", () => {
  it("builds HTTP and stdio snippets using the placeholder when no token is passed", () => {
    const snippets = buildMcpClientSnippets("http://127.0.0.1:3000/");
    expect(snippets.map((s) => s.id)).toEqual([
      "zcode-http",
      "claude-desktop-stdio",
      "cursor-vscode",
      "curl-verify",
    ]);

    const zcode = snippets.find((s) => s.id === "zcode-http");
    expect(zcode?.code).toContain("http://127.0.0.1:3000/mcp");
    expect(zcode?.code).toContain(`Bearer ${MCP_TOKEN_PLACEHOLDER}`);

    const claude = snippets.find((s) => s.id === "claude-desktop-stdio");
    expect(claude?.code).toContain("easycv-mcp");
    expect(claude?.code).toContain("EASYCV_API_KEY");
    expect(claude?.code).toContain("http://127.0.0.1:3000");
  });

  it("embeds a freshly created one-time token when explicitly provided", () => {
    const snippets = buildMcpClientSnippets(
      "https://easycv.example.com",
      "ecv_oneTimeSampleToken123456",
    );
    for (const snippet of snippets) {
      expect(snippet.code).toContain("ecv_oneTimeSampleToken123456");
      expect(snippet.code).not.toContain(MCP_TOKEN_PLACEHOLDER);
    }
  });
});
