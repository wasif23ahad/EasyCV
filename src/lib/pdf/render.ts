import { randomUUID } from "node:crypto";
import { chromium, type Browser } from "playwright";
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
import { pdfRender } from "@/lib/db/schema";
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
} from "./cache";
import { inspectPdf } from "./inspect";
import {
  DEFAULT_PDF_CONCURRENCY,
  createConcurrencyLimiter,
} from "./queue";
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
}

export interface RenderPdfResult {
  pdfBytes: Uint8Array;
  cacheKey: string;
  pageCount: number;
  storagePath: string;
  rendererVersion: string;
  fromCache: boolean;
}

type GlobalPdfRuntime = {
  easycvBrowserPromise?: Promise<Browser>;
  easycvPdfLimiter?: ReturnType<typeof createConcurrencyLimiter>;
};

const globalPdf = globalThis as unknown as GlobalPdfRuntime;

function getLimiter() {
  if (!globalPdf.easycvPdfLimiter) {
    globalPdf.easycvPdfLimiter = createConcurrencyLimiter(
      DEFAULT_PDF_CONCURRENCY,
    );
  }
  return globalPdf.easycvPdfLimiter;
}

export async function getSharedChromiumBrowser(): Promise<Browser> {
  if (globalPdf.easycvBrowserPromise) {
    const existing = await globalPdf.easycvBrowserPromise;
    if (existing.isConnected()) {
      return existing;
    }
  }

  globalPdf.easycvBrowserPromise = chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--font-render-hinting=none"],
  });

  return globalPdf.easycvBrowserPromise;
}

export async function closeSharedChromiumBrowser(): Promise<void> {
  if (!globalPdf.easycvBrowserPromise) return;
  const promise = globalPdf.easycvBrowserPromise;
  globalPdf.easycvBrowserPromise = undefined;
  try {
    const browser = await promise;
    await browser.close();
  } catch {
    // Ignore close errors
  }
}

async function recordPdfRenderInDb(params: {
  userId?: string;
  documentType?: "cv" | "cover_letter";
  sourceId?: string;
  cacheKey: string;
  storagePath: string;
  pageCount: number;
}): Promise<void> {
  if (!params.userId) return;
  try {
    await db
      .insert(pdfRender)
      .values({
        userId: params.userId,
        documentType: params.documentType ?? "cv",
        sourceId: params.sourceId,
        cacheKey: params.cacheKey,
        storagePath: params.storagePath,
        pageCount: params.pageCount,
        rendererVersion: PDF_RENDERER_VERSION,
      })
      .onConflictDoNothing();
  } catch {
    // Database persistence is best-effort when running local headless checks without Postgres
  }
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
    const pdfBytes = await getLimiter().run(async () => {
      const browser = await getSharedChromiumBrowser();
      const context = await browser.newContext({
        colorScheme: "light",
        deviceScaleFactor: 1,
      });

      try {
        const page = await context.newPage();
        const response = await page.goto(targetUrl, {
          waitUntil: "networkidle",
          timeout: 30_000,
        });

        if (!response || !response.ok()) {
          throw new Error(
            `Render route failed with status ${response?.status() ?? "unknown"} for ${renderId}`,
          );
        }

        await page.locator('[data-cv-render-ready="true"]').waitFor({
          state: "visible",
          timeout: 15_000,
        });

        await page.evaluate(async () => {
          if ("fonts" in document) {
            await document.fonts.ready;
          }
        });

        await page.emulateMedia({ media: "print" });

        const rawPdf = await page.pdf({
          format: style.pageSize,
          printBackground: true,
          preferCSSPageSize: true,
        });

        return new Uint8Array(rawPdf);
      } finally {
        await context.close();
      }
    });

    const inspection = inspectPdf(pdfBytes);
    const pageCount = Math.max(1, inspection.pageCount);
    const storagePath = writeCachedPdf(
      cacheKey,
      pdfBytes,
      {
        pageCount,
        rendererVersion: PDF_RENDERER_VERSION,
        createdAt: new Date().toISOString(),
      },
      storageDir,
    );

    await recordPdfRenderInDb({
      userId: input.userId,
      sourceId: input.sourceId,
      cacheKey,
      storagePath,
      pageCount,
    });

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
}

export async function renderCoverLetterPdf(
  input: RenderCoverLetterPdfInput,
): Promise<RenderPdfResult> {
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
    const pdfBytes = await getLimiter().run(async () => {
      const browser = await getSharedChromiumBrowser();
      const context = await browser.newContext({
        colorScheme: "light",
        deviceScaleFactor: 1,
      });

      try {
        const page = await context.newPage();
        const response = await page.goto(targetUrl, {
          waitUntil: "networkidle",
          timeout: 30_000,
        });

        if (!response || !response.ok()) {
          throw new Error(
            `Cover letter render route failed with status ${response?.status() ?? "unknown"} for ${renderId}`,
          );
        }

        await page.locator('[data-cv-render-ready="true"]').waitFor({
          state: "visible",
          timeout: 15_000,
        });

        await page.evaluate(async () => {
          if ("fonts" in document) {
            await document.fonts.ready;
          }
        });

        await page.emulateMedia({ media: "print" });

        const rawPdf = await page.pdf({
          format: style.pageSize,
          printBackground: true,
          preferCSSPageSize: true,
        });

        return new Uint8Array(rawPdf);
      } finally {
        await context.close();
      }
    });

    const inspection = inspectPdf(pdfBytes);
    const pageCount = Math.max(1, inspection.pageCount);
    const storagePath = writeCachedPdf(
      cacheKey,
      pdfBytes,
      {
        pageCount,
        rendererVersion: PDF_RENDERER_VERSION,
        createdAt: new Date().toISOString(),
      },
      storageDir,
    );

    await recordPdfRenderInDb({
      userId: input.userId,
      documentType: "cover_letter",
      sourceId: input.sourceId,
      cacheKey,
      storagePath,
      pageCount,
    });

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
}
