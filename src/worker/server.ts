import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { workerJobSchema } from "../lib/worker/protocol";
const secret = process.env.WORKER_AUTH_SECRET;
if (!secret || secret.length < 32) throw new Error("A separate worker credential of at least 32 characters is required");
let busy = false;
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const supplied = Buffer.from(req.headers.authorization ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) { res.writeHead(401).end(); return; }
  if (req.url === "/health" && req.method === "GET") { res.writeHead(200).end("ok"); return; }
  if (req.url !== "/job" || req.method !== "POST") { res.writeHead(404).end(); return; }
  if (busy) { res.writeHead(429).end(); return; }
  busy = true;
  let child: ReturnType<typeof spawn> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const kill = () => {
    if (!child?.pid) return;
    try { process.kill(process.platform === "win32" ? child.pid : -child.pid, "SIGKILL"); } catch { /* already exited */ }
  };
  res.once("close", () => { if (!res.writableEnded) kill(); });
  try {
    const chunks: Buffer[] = [];
    let size = 0;
    req.setTimeout(10_000, () => req.destroy());
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 8 * 1024 * 1024) { res.writeHead(413).end(); return; }
      chunks.push(Buffer.from(chunk));
    }
    const job = workerJobSchema.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    const result = await new Promise<string>((resolve, reject) => {
      const env: NodeJS.ProcessEnv = { NODE_ENV: "production" };
      for (const key of ["PATH", "SystemRoot", "TEMP", "TMP", "HOME", "PLAYWRIGHT_BROWSERS_PATH", "WORKER_APP_ORIGIN"]) if (process.env[key]) env[key] = process.env[key];
      child = spawn(process.execPath, ["--max-old-space-size=128", fileURLToPath(new URL("./job.mjs", import.meta.url))], { stdio: ["pipe", "pipe", "ignore"], env, detached: process.platform !== "win32" });
      let output = "";
      let outputBytes = 0;
      timer = setTimeout(kill, job.kind === "pdf" ? 35_000 : 15_000);
      child.stdout!.setEncoding("utf8");
      child.stdout!.on("data", (chunk: string) => {
        outputBytes += Buffer.byteLength(chunk);
        if (outputBytes > 16 * 1024 * 1024) { kill(); return; }
        output += chunk;
      });
      child.on("error", reject);
      child.on("close", (code) => {
        const marker = output.lastIndexOf("\nEASYCV_RESULT:");
        if (code !== 0 || marker < 0) reject(new Error("job failed"));
        else resolve(output.slice(marker + "\nEASYCV_RESULT:".length).trim());
      });
      child.stdin!.on("error", () => {});
      child.stdin!.end(JSON.stringify(job));
    });
    res.setHeader("Content-Type", "application/json");
    res.writeHead(200).end(result);
  } catch { if (!res.headersSent) res.writeHead(422).end(); }
  finally { clearTimeout(timer); kill(); busy = false; }
});
server.requestTimeout = 12_000;
server.headersTimeout = 10_000;
server.listen(Number(process.env.WORKER_PORT ?? 3200), process.env.WORKER_HOST ?? "0.0.0.0");
