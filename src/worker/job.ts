import { chromium } from "playwright";
import { parseResumeFile } from "../lib/import";
import { workerJobSchema } from "../lib/worker/protocol";
import { inspectPdf } from "../lib/pdf/inspect";
async function main() {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
  const job = workerJobSchema.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  let result: unknown;
  if (job.kind === "import") {
    result = await parseResumeFile({ ...job, bytes: job.bytes ? new Uint8Array(Buffer.from(job.bytes, "base64")) : undefined });
  } else {
    const target = new URL(job.url);
    const allowed = new URL(process.env.WORKER_APP_ORIGIN ?? "http://easycv-web.internal:3000").origin;
    if (target.origin !== allowed || !/^\/render\/(cv|cover-letter)\/[a-zA-Z0-9-]+$/.test(target.pathname)) throw new Error("Invalid render target");
    const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-setuid-sandbox", "--font-render-hinting=none", "--disable-dev-shm-usage"] });
    try {
      const context = await browser.newContext({ colorScheme: "light", deviceScaleFactor: 1, serviceWorkers: "block", javaScriptEnabled: false });
      await context.route("**/*", (route) => new URL(route.request().url()).origin === allowed ? route.continue() : route.abort());
      const page = await context.newPage();
      const response = await page.goto(job.url, { waitUntil: "networkidle", timeout: 25_000 });
      if (!response?.ok()) throw new Error("Render unavailable");
      await page.locator('[data-cv-render-ready="true"]').waitFor({ state: "visible", timeout: 5000 });
      await page.evaluate(async () => { await document.fonts.ready; });
      await page.emulateMedia({ media: "print" });
      const pdf = await page.pdf({ format: job.pageSize, printBackground: true, preferCSSPageSize: true });
      result = { pdf: pdf.toString("base64"), pageCount: Math.max(1, inspectPdf(new Uint8Array(pdf)).pageCount) };
    } finally { await browser.close(); }
  }
  process.stdout.write(`\nEASYCV_RESULT:${JSON.stringify(result)}\n`);
}
main().catch(() => { process.stderr.write("Document processing failed\n"); process.exitCode = 1; });
