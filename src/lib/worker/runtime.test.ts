import { createServer } from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { describe, expect, it } from "vitest";

describe("document process deadline", () => {
  it("terminates a stalled browser job and admits a fresh parser process afterwards", async () => {
    const built = spawnSync(process.execPath, ["scripts/build-worker.mjs"], { windowsHide: true });
    expect(built.status).toBe(0);
    // A private fixture origin deliberately never finishes the render response.
    const origin = createServer((_request, _response) => {});
    origin.listen(0, "127.0.0.1"); await once(origin, "listening");
    const address = origin.address();
    if (!address || typeof address === "string") throw new Error("Fixture origin missing");
    const app = `http://127.0.0.1:${address.port}`;
    const credential = "isolated-worker-runtime-credential-32-characters";
    const child = spawn(process.execPath, [".worker/server.mjs"], {
      env: { NODE_ENV: "test", PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMP: process.env.TMP, HOME: process.env.HOME, PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH, WORKER_PORT: "0", WORKER_APP_ORIGIN: app, WORKER_AUTH_SECRET: credential, WORKER_JOB_TIMEOUT_MS: "1200" },
      stdio: ["ignore", "pipe", "ignore"], windowsHide: true,
    });
    try {
      const port = await new Promise<number>((resolve, reject) => {
        let output = "";
        child.stdout!.on("data", (chunk: Buffer) => { output += chunk.toString(); const ready = /worker-ready:(\d+)/.exec(output); if (ready) resolve(Number(ready[1])); });
        child.on("error", reject); child.on("exit", () => reject(new Error("Worker exited before readiness")));
      });
      const worker = `http://127.0.0.1:${port}`;
      const headers = { authorization: `Bearer ${credential}`, "content-type": "application/json" };
      const result = await fetch(`${worker}/job`, { method: "POST", headers, body: JSON.stringify({ kind: "pdf", url: `${app}/render/cv/deadline`, pageSize: "A4" }), signal: AbortSignal.timeout(8000) });
      expect(result.status).toBe(503);
      expect((await fetch(`${worker}/health`, { headers })).status).toBe(200);
      const recovered = await fetch(`${worker}/job`, { method: "POST", headers, body: JSON.stringify({ kind: "import", sourceType: "paste", text: "Worker Recovery\nworker@example.com" }), signal: AbortSignal.timeout(5000) });
      expect(recovered.status).toBe(200);
    } finally {
      child.kill(); origin.closeAllConnections(); origin.close();
      if (child.exitCode === null) await once(child, "exit");
    }
  }, 20_000);
});
