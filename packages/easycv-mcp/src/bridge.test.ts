import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import {
  forwardJsonRpcLine,
  parseMcpHttpResponseFrames,
  resolveMcpEndpoint,
  startStdioBridge,
} from "./bridge.mjs";

describe("easycv-mcp stdio bridge", () => {
  it("normalizes base URLs and /mcp URLs while rejecting non-http schemes", () => {
    expect(resolveMcpEndpoint("http://127.0.0.1:3000")).toBe(
      "http://127.0.0.1:3000/mcp",
    );
    expect(resolveMcpEndpoint("http://127.0.0.1:3000/")).toBe(
      "http://127.0.0.1:3000/mcp",
    );
    expect(resolveMcpEndpoint("https://easycv.app/mcp/")).toBe(
      "https://easycv.app/mcp",
    );
    expect(() => resolveMcpEndpoint("ftp://easycv.app")).toThrow();
  });

  it("extracts JSON-RPC frames from both JSON and SSE HTTP responses", () => {
    const jsonFrames = parseMcpHttpResponseFrames(
      "application/json",
      '{\n  "jsonrpc": "2.0",\n  "id": 1,\n  "result": { "ok": true }\n}',
    );
    expect(jsonFrames).toEqual(['{"jsonrpc":"2.0","id":1,"result":{"ok":true}}']);

    const sseFrames = parseMcpHttpResponseFrames(
      "text/event-stream",
      'event: message\ndata: {"jsonrpc":"2.0","id":2,"result":{"tools":[]}}\n\n',
    );
    expect(sseFrames).toEqual(['{"jsonrpc":"2.0","id":2,"result":{"tools":[]}}']);
  });

  it("forwards stdio requests with Authorization Bearer header, silences 202 notifications, and surfaces 401/429 as JSON-RPC errors", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          'event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{"tools":[{"name":"get_account"}]}}\n\n',
          { status: 200, headers: { "Content-Type": "text/event-stream" } },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 202 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: "unauthorized",
            message: "Invalid bearer token",
          }),
          { status: 401, headers: { "Content-Type": "application/json" } },
        ),
      );

    const input = new PassThrough();
    const output = new PassThrough();
    const errorOutput = new PassThrough();

    let stdoutData = "";
    output.on("data", (chunk: Buffer) => {
      stdoutData += chunk.toString("utf8");
    });

    const bridge = startStdioBridge({
      endpoint: "http://127.0.0.1:3000/mcp",
      apiKey: "ecv_secretBridgeTestToken",
      input,
      output,
      errorOutput,
      fetchImpl: fetchMock,
    });

    input.write('{"jsonrpc":"2.0","id":1,"method":"tools/list"}\n');
    input.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
    input.write('{"jsonrpc":"2.0","id":2,"method":"ping"}\n');
    input.end();

    await bridge.done;

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const firstCallInit = fetchMock.mock.calls[0]?.[1];
    expect(
      (firstCallInit?.headers as Record<string, string>)?.Authorization,
    ).toBe("Bearer ecv_secretBridgeTestToken");

    const lines = stdoutData
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toEqual({
      jsonrpc: "2.0",
      id: 1,
      result: { tools: [{ name: "get_account" }] },
    });
    expect(lines[1]?.id).toBe(2);
    expect((lines[1]?.error as { message: string })?.message).toContain("401");
    expect(stdoutData).not.toContain("ecv_secretBridgeTestToken");

    const invalidFrames = await forwardJsonRpcLine({
      endpoint: "http://127.0.0.1:3000/mcp",
      apiKey: "ecv_test",
      rawLine: "{not-json",
      fetchImpl: fetchMock,
    });
    expect(invalidFrames[0]).toContain("-32700");
  });
});
