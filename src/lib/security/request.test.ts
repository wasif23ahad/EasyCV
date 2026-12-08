import { describe, expect, it } from "vitest";
import { readBoundedBody, ServiceError, withRequestLimits } from "./request";

function streamed(parts: number[]) {
  return new Request("http://localhost/api/test", { method: "POST", body: new ReadableStream({ start(controller) { for (const n of parts) controller.enqueue(new Uint8Array(n)); controller.close(); } }), duplex: "half" } as RequestInit);
}
describe("streaming request caps", () => {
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
