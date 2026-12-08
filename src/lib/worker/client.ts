import type { ParsedResumeImport, ParseResumeFileInput } from "@/lib/import";
import { cvDocumentSchema } from "@/lib/cv/schema";
import { createConcurrencyLimiter, type QueueOptions } from "@/lib/pdf/queue";
import { ServiceError } from "@/lib/security/request";
import type { WorkerJob } from "./protocol";
const runtime = globalThis as typeof globalThis & { easycvDocumentQueue?: ReturnType<typeof createConcurrencyLimiter> };
export function getDocumentQueue() { return runtime.easycvDocumentQueue ??= createConcurrencyLimiter(); }
export function workerConfiguration() {
  const url = process.env.DOCUMENT_WORKER_URL;
  const secret = process.env.WORKER_AUTH_SECRET;
  if (!url || !secret) throw new ServiceError(503, "worker_unavailable", "Document worker is unavailable.");
  return { url: url.replace(/\/$/, ""), secret };
}
export async function documentWorkerReady(): Promise<boolean> {
  try {
    const { url, secret } = workerConfiguration();
    return (await fetch(`${url}/health`, { headers: { authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(2000), cache: "no-store" })).ok;
  } catch { return false; }
}
export async function executeWorkerJob(job: WorkerJob, signal?: AbortSignal): Promise<unknown> {
  const { url, secret } = workerConfiguration();
  try {
    const response = await fetch(`${url}/job`, {
      method: "POST", headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
      body: JSON.stringify(job), signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(40_000)]) : AbortSignal.timeout(40_000),
    });
    if (!response.ok) throw new ServiceError(response.status === 429 ? 429 : response.status === 422 ? 422 : 503, "document_job_failed", "Document processing failed. Please try again.");
    return await response.json();
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    throw new ServiceError(503, "worker_unavailable", "Document worker is unavailable. Please retry.");
  }
}
export async function importUsingWorker(input: ParseResumeFileInput, options: QueueOptions): Promise<ParsedResumeImport> {
  return getDocumentQueue().run(async () => {
    const result = await executeWorkerJob({ kind: "import", sourceType: input.sourceType, bytes: input.bytes ? Buffer.from(input.bytes).toString("base64") : undefined, text: input.text, fileName: input.fileName }, options.signal) as ParsedResumeImport;
    result.document = cvDocumentSchema.parse(result.document);
    return result;
  }, options);
}
