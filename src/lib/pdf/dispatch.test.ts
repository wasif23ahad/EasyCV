import { mkdtempSync, rmSync, readdirSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getDocumentQueue } from "@/lib/worker/client";
import { renderPdf } from "./render";
import { createEmptyCvDocument } from "@/lib/cv/schema";
import { RENDER_TOKEN_TTL_MS } from "./token";
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe("dispatch-time signing", () => {
  it("creates no render payload while waiting and signs only after admission", async () => {
    const storageDir = mkdtempSync(path.join(os.tmpdir(), "easycv-dispatch-"));
    let release!: () => void;
    const queue = getDocumentQueue();
    const blocker = queue.run(() => new Promise<void>((r) => { release = r; }), { owner: "blocker" });
    vi.stubEnv("DOCUMENT_WORKER_URL", "http://worker.fixture"); vi.stubEnv("WORKER_AUTH_SECRET", "a-worker-fixture-credential-with-32-characters");
    const now = Date.now() + 5 * 60 * 1000;
    let signedExpiry = 0;
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      const job = JSON.parse(init.body as string) as { url: string };
      signedExpiry = Number(new URL(job.url).searchParams.get("token")!.split(".")[0]);
      return Response.json({ pdf: Buffer.from("%PDF-1.7\n%%EOF").toString("base64"), pageCount: 1 });
    });
    try {
      const rendering = renderPdf({ document: createEmptyCvDocument(), storageDir, bypassCache: true });
      await Promise.resolve();
      expect(queue.pendingCount()).toBe(1);
      expect(existsSync(path.join(storageDir, "render-jobs"))).toBe(false);
      vi.spyOn(Date, "now").mockReturnValue(now);
      release(); await blocker; await rendering;
      expect(signedExpiry).toBe(now + RENDER_TOKEN_TTL_MS);
      expect(readdirSync(path.join(storageDir, "render-jobs"))).toHaveLength(0);
    } finally { release(); rmSync(storageDir, { force: true, recursive: true }); }
  });
});
