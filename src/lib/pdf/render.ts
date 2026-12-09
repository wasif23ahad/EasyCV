import { randomUUID } from "node:crypto";
import path from "node:path";
import { eq } from "drizzle-orm";
import { checkHttpRateLimit } from "@/lib/security/rate-limit";
import { ServiceError } from "@/lib/security/request";
import { executeWorkerJob, getDocumentQueue } from "@/lib/worker/client";
import {
  coverLetterContentSchema,
  type CoverLetterContent,
} from "@/lib/cv/cover-letter";
import {
  cvDocumentSchema,
  cvStyleOverridesSchema,
  type CvDocument,
  type CvStyleOverrides,
} from "@/lib/cv/schema";
import {
  getTemplateOrDefault,
  resolveTemplateStyle,
} from "@/lib/cv/templates";
import { db } from "@/lib/db";
import { pdfRender, user } from "@/lib/db/schema";
import { getServerEnv } from "@/lib/env";
import {
  PDF_RENDERER_VERSION,
  computeCoverLetterPdfCacheKey,
  computePdfCacheKey,
  deleteEphemeralCoverLetterJob,
  deleteEphemeralRenderJob,
  getDefaultStorageDir,
  pruneExpiredRenderJobs,
  readCachedPdf,
  saveEphemeralCoverLetterJob,
  saveEphemeralRenderJob,
  writeCachedPdf,
  deleteCachedPdfByKey,
  prunePdfStorage,
} from "./cache";


import { signRenderToken } from "./token";

export interface RenderPdfInput {
  document: CvDocument;
  templateId?: string;
  styleOverrides?: CvStyleOverrides;
  userId?: string;
  sourceId?: string;
  baseUrl?: string;
  storageDir?: string;
  bypassCache?: boolean;
  signal?: AbortSignal;
}

export interface RenderPdfResult {
  pdfBytes: Uint8Array;
  cacheKey: string;
  pageCount: number;
  storagePath: string;
  rendererVersion: string;
  fromCache: boolean;
}

export async function closeSharedChromiumBrowser(): Promise<void> {}

function checkPdfLimit(userId?: string) {
  if (userId && !checkHttpRateLimit({ namespace: "pdf", key: userId, maxRequests: 30, windowMs: 60_000 }).allowed) {
    throw new ServiceError(429, "rate_limited", "Too many PDF requests. Please retry shortly.");
  }
}

async function recordPdfRenderInDb(params: {
  userId?: string; documentType?: "cv" | "cover_letter"; sourceId?: string;
  cacheKey: string; storagePath: string; pageCount: number;
  storageDir?: string; publish?: () => void;
}): Promise<void> {
  if (!params.userId) { params.publish?.(); return; }
  // Publication and account deletion take the same user-row lock. A late worker
  // result cannot recreate files after deletion has committed.
  await db.transaction(async (tx) => {
    const [owner] = await tx.select({ id: user.id }).from(user).where(eq(user.id, params.userId!)).for("update");
    if (!owner) throw new ServiceError(404, "account_deleted", "This account is no longer available.");
    try {
      params.publish?.();
      await tx.insert(pdfRender).values({
        userId: params.userId!, documentType: params.documentType ?? "cv", sourceId: params.sourceId,
        cacheKey: params.cacheKey, storagePath: params.storagePath, pageCount: params.pageCount, rendererVersion: PDF_RENDERER_VERSION,
      }).onConflictDoUpdate({ target: pdfRender.cacheKey, set: { storagePath: params.storagePath, pageCount: params.pageCount, rendererVersion: PDF_RENDERER_VERSION, createdAt: new Date() } });
    } catch (error) {
      if (params.publish) deleteCachedPdfByKey(params.cacheKey, params.storageDir);
      throw error;
    }
  }).catch((error: unknown) => {
    if (params.publish) deleteCachedPdfByKey(params.cacheKey, params.storageDir);
    throw error;
  });
}

function isLoopbackHost(hostname: string): boolean {
  return (
    hostname === "127.0.0.1" || hostname === "localhost" || hostname === "::1"
  );
}

/**
 * Resolves the loopback URL headless Chromium should navigate to for internal
 * `/render/*` routes, avoiding build-time inlined `NEXT_PUBLIC_*` values or
 * unnecessary round-trips through an external reverse proxy.
 */
export function resolveInternalRenderBaseUrl(requestUrl?: string): string {
  const override = process.env["INTERNAL_APP_URL"]?.trim();
  if (override) {
    return override.replace(/\/+$/, "");
  }

  // Next middleware may normalize the request host. Prefer the configured
  // loopback origin so the private worker always sees its allowlisted host.
  const configured = new URL(getServerEnv().BETTER_AUTH_URL);
  if (isLoopbackHost(configured.hostname)) return configured.origin;

  if (requestUrl) {
    try {
      const parsed = new URL(requestUrl);
      if (isLoopbackHost(parsed.hostname)) {
        return parsed.origin;
      }
    } catch {
      // Fall through to env/port lookup
    }
  }

  const envUrl = getServerEnv().BETTER_AUTH_URL;
  try {
    const parsedEnv = new URL(envUrl);
    if (isLoopbackHost(parsedEnv.hostname)) {
      return parsedEnv.origin;
    }
  } catch {
    // Fall through to local port
  }

  const port = process.env["PORT"]?.trim() || "3000";
  return `http://127.0.0.1:${port}`;
}

export async function renderPdf(
  input: RenderPdfInput,
): Promise<RenderPdfResult> {
  checkPdfLimit(input.userId);
  const parsedDoc = cvDocumentSchema.parse(input.document);
  const parsedOverrides = input.styleOverrides
    ? cvStyleOverridesSchema.parse(input.styleOverrides)
    : undefined;

  const preset = getTemplateOrDefault(input.templateId);
  const style = resolveTemplateStyle(preset.id, parsedOverrides);
  const storageDir = input.storageDir ?? getDefaultStorageDir();

  const cacheKey = computePdfCacheKey({
    document: parsedDoc,
    templateId: preset.id,
    style,
    rendererVersion: PDF_RENDERER_VERSION,
    userId: input.userId,
  });

  if (!input.bypassCache) {
    const cached = readCachedPdf(cacheKey, storageDir);
    if (cached) {
      await recordPdfRenderInDb({
        userId: input.userId,
        sourceId: input.sourceId,
        cacheKey,
        storagePath: cached.storagePath,
        pageCount: cached.metadata.pageCount,
      });
      return {
        pdfBytes: cached.pdfBytes,
        cacheKey,
        pageCount: cached.metadata.pageCount,
        storagePath: cached.storagePath,
        rendererVersion: cached.metadata.rendererVersion,
        fromCache: true,
      };
    }
  }

  const env = getServerEnv();
  const baseUrl = (
    input.baseUrl ?? resolveInternalRenderBaseUrl()
  ).replace(/\/+$/, "");
  const renderId = randomUUID();

  return getDocumentQueue().run(async () => {
  pruneExpiredRenderJobs(Date.now(), storageDir);
  saveEphemeralRenderJob(
    {
      renderId,
      document: parsedDoc,
      templateId: preset.id,
      styleOverrides: parsedOverrides,
    },
    storageDir,
  );

  const token = signRenderToken(renderId, env.BETTER_AUTH_SECRET);
  const targetUrl = `${baseUrl}/render/cv/${encodeURIComponent(renderId)}?token=${encodeURIComponent(token)}`;

  try {
    const result = await executeWorkerJob({ kind: "pdf", url: targetUrl, pageSize: style.pageSize }, input.signal) as { pdf: string; pageCount: number };
    const pdfBytes = new Uint8Array(Buffer.from(result.pdf, "base64"));

    const pageCount = Math.max(1, result.pageCount);
    const storagePath = path.join(storageDir, "pdfs", `${cacheKey}.pdf`);
    await recordPdfRenderInDb({
      userId: input.userId,
      sourceId: input.sourceId,
      cacheKey,
      storagePath,
      pageCount,
      storageDir,
      publish: () => { writeCachedPdf(cacheKey, pdfBytes, { pageCount, rendererVersion: PDF_RENDERER_VERSION, createdAt: new Date().toISOString() }, storageDir); },
    });
    prunePdfStorage({ storageDir });

    return {
      pdfBytes,
      cacheKey,
      pageCount,
      storagePath,
      rendererVersion: PDF_RENDERER_VERSION,
      fromCache: false,
    };
  } finally {
    deleteEphemeralRenderJob(renderId, storageDir);
  }
  }, { owner: input.userId, signal: input.signal });
}

export interface RenderCoverLetterPdfInput {
  content: CoverLetterContent;
  templateId?: string;
  styleOverrides?: CvStyleOverrides;
  userId?: string;
  sourceId?: string;
  baseUrl?: string;
  storageDir?: string;
  bypassCache?: boolean;
  signal?: AbortSignal;
}

export async function renderCoverLetterPdf(
  input: RenderCoverLetterPdfInput,
): Promise<RenderPdfResult> {
  checkPdfLimit(input.userId);
  const parsedContent = coverLetterContentSchema.parse(input.content);
  const parsedOverrides = input.styleOverrides
    ? cvStyleOverridesSchema.parse(input.styleOverrides)
    : undefined;

  const preset = getTemplateOrDefault(input.templateId);
  const style = resolveTemplateStyle(preset.id, parsedOverrides);
  const storageDir = input.storageDir ?? getDefaultStorageDir();

  const cacheKey = computeCoverLetterPdfCacheKey({
    content: parsedContent,
    templateId: preset.id,
    style,
    rendererVersion: PDF_RENDERER_VERSION,
    userId: input.userId,
  });

  if (!input.bypassCache) {
    const cached = readCachedPdf(cacheKey, storageDir);
    if (cached) {
      await recordPdfRenderInDb({
        userId: input.userId,
        documentType: "cover_letter",
        sourceId: input.sourceId,
        cacheKey,
        storagePath: cached.storagePath,
        pageCount: cached.metadata.pageCount,
      });
      return {
        pdfBytes: cached.pdfBytes,
        cacheKey,
        pageCount: cached.metadata.pageCount,
        storagePath: cached.storagePath,
        rendererVersion: cached.metadata.rendererVersion,
        fromCache: true,
      };
    }
  }

  const env = getServerEnv();
  const baseUrl = (
    input.baseUrl ?? resolveInternalRenderBaseUrl()
  ).replace(/\/+$/, "");
  const renderId = randomUUID();

  return getDocumentQueue().run(async () => {
  pruneExpiredRenderJobs(Date.now(), storageDir);
  saveEphemeralCoverLetterJob(
    {
      renderId,
      content: parsedContent,
      templateId: preset.id,
      styleOverrides: parsedOverrides,
    },
    storageDir,
  );

  const token = signRenderToken(renderId, env.BETTER_AUTH_SECRET);
  const targetUrl = `${baseUrl}/render/cover-letter/${encodeURIComponent(renderId)}?token=${encodeURIComponent(token)}`;

  try {
    const result = await executeWorkerJob({ kind: "pdf", url: targetUrl, pageSize: style.pageSize }, input.signal) as { pdf: string; pageCount: number };
    const pdfBytes = new Uint8Array(Buffer.from(result.pdf, "base64"));

    const pageCount = Math.max(1, result.pageCount);
    const storagePath = path.join(storageDir, "pdfs", `${cacheKey}.pdf`);
    await recordPdfRenderInDb({
      userId: input.userId,
      documentType: "cover_letter",
      sourceId: input.sourceId,
      cacheKey,
      storagePath,
      pageCount,
      storageDir,
      publish: () => { writeCachedPdf(cacheKey, pdfBytes, { pageCount, rendererVersion: PDF_RENDERER_VERSION, createdAt: new Date().toISOString() }, storageDir); },
    });
    prunePdfStorage({ storageDir });

    return {
      pdfBytes,
      cacheKey,
      pageCount,
      storagePath,
      rendererVersion: PDF_RENDERER_VERSION,
      fromCache: false,
    };
  } finally {
    deleteEphemeralCoverLetterJob(renderId, storageDir);
  }
  }, { owner: input.userId, signal: input.signal });
}
