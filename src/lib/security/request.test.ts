import { describe, expect, it } from "vitest";
import { readBoundedBody, ServiceError, withRequestLimits, assertSameOrigin } from "./request";

function streamed(parts: number[]) {
  return new Request("http://localhost/api/test", { method: "POST", body: new ReadableStream({ start(controller) { for (const n of parts) controller.enqueue(new Uint8Array(n)); controller.close(); } }), duplex: "half" } as RequestInit);
}
describe("streaming request caps", () => {
  it("caps downstream parsers even when they swallow stream errors and cancels unread bodies", async () => {
    const response = await withRequestLimits(async (request) => {
      try { await request.json(); } catch { return Response.json({}, { status: 400 }); }
      return Response.json({});
    })(streamed([3 * 1024 * 1024, 3 * 1024 * 1024]), undefined);
    expect(response.status).toBe(413);
    let cancelled = false;
    const request = new Request("http://localhost/api/test", { method: "POST", body: new ReadableStream({ pull(controller) { controller.enqueue(new Uint8Array(10)); }, cancel() { cancelled = true; } }), duplex: "half" } as RequestInit);
    const denied = await withRequestLimits(async () => Response.json({}, { status: 401 }))(request, undefined);
    expect(denied.status).toBe(401);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(cancelled).toBe(true);
  });
  it("rejects cross-origin browser writes while retaining originless client compatibility", () => {
    expect(() => assertSameOrigin(new Request("http://localhost/api/test", { headers: { origin: "https://attacker.invalid" } }))).toThrow();
    expect(() => assertSameOrigin(new Request("http://localhost/api/test", { headers: { "sec-fetch-site": "cross-site" } }))).toThrow();
    expect(() => assertSameOrigin(new Request("http://localhost/api/test"))).not.toThrow();
  });
  it("counts chunked bytes before allowing parsing", async () => {
    expect((await readBoundedBody(streamed([10, 10]), 20)).byteLength).toBe(20);
    await expect(readBoundedBody(streamed([10, 11]), 20)).rejects.toMatchObject({ status: 413 });
    const declared = new Request("http://localhost", { method: "POST", headers: { "Content-Length": "100" }, body: "x" });
    await expect(readBoundedBody(declared, 20)).rejects.toMatchObject({ status: 413 });
  });
  it("expires slow streams and returns structured capacity/unavailable errors", async () => {
    const request = new Request("http://localhost", { method: "POST", body: new ReadableStream({ start() {} }), duplex: "half" } as RequestInit);
    await expect(readBoundedBody(request, 20, 5)).rejects.toMatchObject({ status: 408 });
    const response = await withRequestLimits(async () => { throw new ServiceError(503, "worker_unavailable", "Try later"); })(new Request("http://localhost"), undefined);
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
