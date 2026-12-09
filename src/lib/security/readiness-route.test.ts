import { describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ execute: vi.fn(), worker: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { execute: mocks.execute } }));
vi.mock("@/lib/worker/client", () => ({ documentWorkerReady: mocks.worker }));
import { GET } from "@/app/api/health/route";
describe("readiness HTTP status", () => {
  it("returns 503 for PostgreSQL and worker outages", async () => {
    mocks.execute.mockRejectedValue(new Error("database offline")); mocks.worker.mockResolvedValue(true);
    expect((await GET(new Request("http://localhost/api/health"), undefined)).status).toBe(503);
    mocks.execute.mockResolvedValue({}); mocks.worker.mockResolvedValue(false);
    expect((await GET(new Request("http://localhost/api/health"), undefined)).status).toBe(503);
    mocks.worker.mockResolvedValue(true);
    expect((await GET(new Request("http://localhost/api/health"), undefined)).status).toBe(200);
  });
});
