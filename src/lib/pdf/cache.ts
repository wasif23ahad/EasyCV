import { createHash, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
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
import type { TemplateDefaultStyle } from "@/lib/cv/templates";
import { RENDER_TOKEN_TTL_MS } from "./token";

export const PDF_RENDERER_VERSION = "1.0.0" as const;

export function getDefaultStorageDir(): string {
  return process.env.EASYCV_STORAGE_DIR ?? path.join(process.cwd(), "storage");
}

function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableSerialize(item)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const sortedKeys = Object.keys(obj).sort();
  const entries = sortedKeys
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${stableSerialize(obj[k])}`);
  return `{${entries.join(",")}}`;
}

export interface PdfCacheKeyInput {
  document: CvDocument;
  templateId: string;
  style: TemplateDefaultStyle;
  rendererVersion?: string;
}

export function computePdfCacheKey(input: PdfCacheKeyInput): string {
  const canonical = stableSerialize({
    rendererVersion: input.rendererVersion ?? PDF_RENDERER_VERSION,
    templateId: input.templateId,
    style: input.style,
    document: input.document,
  });

  return createHash("sha256").update(canonical).digest("hex");
}

export interface CachedPdfMetadata {
  pageCount: number;
  rendererVersion: string;
  createdAt: string;
}

export interface CachedPdfEntry {
  pdfBytes: Uint8Array;
  storagePath: string;
  metadata: CachedPdfMetadata;
}

function sanitizeKey(id: string): string {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
    throw new Error(`Invalid storage key "${id}"`);
  }
  return id;
}

export function readCachedPdf(
  cacheKey: string,
  storageDir: string = getDefaultStorageDir(),
): CachedPdfEntry | null {
  const safeKey = sanitizeKey(cacheKey);
  const pdfDir = path.join(storageDir, "pdfs");
  const pdfPath = path.join(pdfDir, `${safeKey}.pdf`);
  const metaPath = path.join(pdfDir, `${safeKey}.meta.json`);

  if (!existsSync(pdfPath) || !existsSync(metaPath)) {
    return null;
  }

  try {
    const pdfBuf = readFileSync(pdfPath);
    const meta = JSON.parse(readFileSync(metaPath, "utf8")) as CachedPdfMetadata;
    if (typeof meta.pageCount !== "number" || meta.pageCount < 1) {
      return null;
    }
    return {
      pdfBytes: new Uint8Array(pdfBuf),
      storagePath: pdfPath,
      metadata: meta,
    };
  } catch {
    return null;
  }
}

export function writeCachedPdf(
  cacheKey: string,
  pdfBytes: Uint8Array,
  metadata: CachedPdfMetadata,
  storageDir: string = getDefaultStorageDir(),
): string {
  const safeKey = sanitizeKey(cacheKey);
  const pdfDir = path.join(storageDir, "pdfs");
  mkdirSync(pdfDir, { recursive: true });

  const pdfPath = path.join(pdfDir, `${safeKey}.pdf`);
  const metaPath = path.join(pdfDir, `${safeKey}.meta.json`);
  const tmpSuffix = `.tmp.${randomUUID()}`;

  writeFileSync(`${pdfPath}${tmpSuffix}`, pdfBytes);
  renameSync(`${pdfPath}${tmpSuffix}`, pdfPath);

  writeFileSync(`${metaPath}${tmpSuffix}`, JSON.stringify(metadata), "utf8");
  renameSync(`${metaPath}${tmpSuffix}`, metaPath);

  return pdfPath;
}

export function deleteCachedPdfByKey(
  cacheKey: string,
  storageDir: string = getDefaultStorageDir(),
): void {
  try {
    const safeKey = sanitizeKey(cacheKey);
    const pdfDir = path.join(storageDir, "pdfs");
    rmSync(path.join(pdfDir, `${safeKey}.pdf`), { force: true });
    rmSync(path.join(pdfDir, `${safeKey}.meta.json`), { force: true });
  } catch {
    // Best-effort cleanup; ignore missing files or invalid keys
  }
}

export interface EphemeralRenderJob {
  renderId: string;
  document: CvDocument;
  templateId: string;
  styleOverrides?: CvStyleOverrides;
  expiresAtMs: number;
}

export function saveEphemeralRenderJob(
  job: Omit<EphemeralRenderJob, "expiresAtMs"> & { expiresAtMs?: number },
  storageDir: string = getDefaultStorageDir(),
): EphemeralRenderJob {
  const safeId = sanitizeKey(job.renderId);
  const jobsDir = path.join(storageDir, "render-jobs");
  mkdirSync(jobsDir, { recursive: true });

  const stored: EphemeralRenderJob = {
    renderId: safeId,
    document: job.document,
    templateId: job.templateId,
    styleOverrides: job.styleOverrides,
    expiresAtMs: job.expiresAtMs ?? Date.now() + RENDER_TOKEN_TTL_MS,
  };

  const targetPath = path.join(jobsDir, `${safeId}.json`);
  const tmpPath = `${targetPath}.tmp.${randomUUID()}`;
  writeFileSync(tmpPath, JSON.stringify(stored), "utf8");
  renameSync(tmpPath, targetPath);

  return stored;
}

export function loadEphemeralRenderJob(
  renderId: string,
  nowMs: number = Date.now(),
  storageDir: string = getDefaultStorageDir(),
): EphemeralRenderJob | null {
  let safeId: string;
  try {
    safeId = sanitizeKey(renderId);
  } catch {
    return null;
  }

  const targetPath = path.join(storageDir, "render-jobs", `${safeId}.json`);
  if (!existsSync(targetPath)) {
    return null;
  }

  try {
    const raw = JSON.parse(readFileSync(targetPath, "utf8")) as EphemeralRenderJob;
    if (
      typeof raw.expiresAtMs !== "number" ||
      raw.expiresAtMs < nowMs ||
      typeof raw.templateId !== "string"
    ) {
      rmSync(targetPath, { force: true });
      return null;
    }

    const parsedDoc = cvDocumentSchema.safeParse(raw.document);
    if (!parsedDoc.success) return null;

    const parsedOverrides = raw.styleOverrides
      ? cvStyleOverridesSchema.safeParse(raw.styleOverrides)
      : null;

    return {
      renderId: safeId,
      document: parsedDoc.data,
      templateId: raw.templateId,
      styleOverrides: parsedOverrides?.success ? parsedOverrides.data : undefined,
      expiresAtMs: raw.expiresAtMs,
    };
  } catch {
    return null;
  }
}

export function deleteEphemeralRenderJob(
  renderId: string,
  storageDir: string = getDefaultStorageDir(),
): void {
  try {
    const safeId = sanitizeKey(renderId);
    const targetPath = path.join(storageDir, "render-jobs", `${safeId}.json`);
    rmSync(targetPath, { force: true });
  } catch {
    // Ignore cleanup errors
  }
}

export interface CoverLetterPdfCacheKeyInput {
  content: CoverLetterContent;
  templateId: string;
  style: TemplateDefaultStyle;
  rendererVersion?: string;
}

export function computeCoverLetterPdfCacheKey(
  input: CoverLetterPdfCacheKeyInput,
): string {
  const canonical = stableSerialize({
    kind: "cover_letter",
    rendererVersion: input.rendererVersion ?? PDF_RENDERER_VERSION,
    templateId: input.templateId,
    style: input.style,
    content: input.content,
  });

  return createHash("sha256").update(canonical).digest("hex");
}

export interface EphemeralCoverLetterRenderJob {
  renderId: string;
  content: CoverLetterContent;
  templateId: string;
  styleOverrides?: CvStyleOverrides;
  expiresAtMs: number;
}

export function saveEphemeralCoverLetterJob(
  job: Omit<EphemeralCoverLetterRenderJob, "expiresAtMs"> & {
    expiresAtMs?: number;
  },
  storageDir: string = getDefaultStorageDir(),
): EphemeralCoverLetterRenderJob {
  const safeId = sanitizeKey(job.renderId);
  const jobsDir = path.join(storageDir, "render-jobs");
  mkdirSync(jobsDir, { recursive: true });

  const stored: EphemeralCoverLetterRenderJob = {
    renderId: safeId,
    content: job.content,
    templateId: job.templateId,
    styleOverrides: job.styleOverrides,
    expiresAtMs: job.expiresAtMs ?? Date.now() + RENDER_TOKEN_TTL_MS,
  };

  const targetPath = path.join(jobsDir, `cl-${safeId}.json`);
  const tmpPath = `${targetPath}.tmp.${randomUUID()}`;
  writeFileSync(tmpPath, JSON.stringify(stored), "utf8");
  renameSync(tmpPath, targetPath);

  return stored;
}

export function loadEphemeralCoverLetterJob(
  renderId: string,
  nowMs: number = Date.now(),
  storageDir: string = getDefaultStorageDir(),
): EphemeralCoverLetterRenderJob | null {
  let safeId: string;
  try {
    safeId = sanitizeKey(renderId);
  } catch {
    return null;
  }

  const targetPath = path.join(storageDir, "render-jobs", `cl-${safeId}.json`);
  if (!existsSync(targetPath)) {
    return null;
  }

  try {
    const raw = JSON.parse(
      readFileSync(targetPath, "utf8"),
    ) as EphemeralCoverLetterRenderJob;
    if (
      typeof raw.expiresAtMs !== "number" ||
      raw.expiresAtMs < nowMs ||
      typeof raw.templateId !== "string"
    ) {
      rmSync(targetPath, { force: true });
      return null;
    }

    const parsedContent = coverLetterContentSchema.safeParse(raw.content);
    if (!parsedContent.success) return null;

    const parsedOverrides = raw.styleOverrides
      ? cvStyleOverridesSchema.safeParse(raw.styleOverrides)
      : null;

    return {
      renderId: safeId,
      content: parsedContent.data,
      templateId: raw.templateId,
      styleOverrides: parsedOverrides?.success ? parsedOverrides.data : undefined,
      expiresAtMs: raw.expiresAtMs,
    };
  } catch {
    return null;
  }
}

export function deleteEphemeralCoverLetterJob(
  renderId: string,
  storageDir: string = getDefaultStorageDir(),
): void {
  try {
    const safeId = sanitizeKey(renderId);
    const targetPath = path.join(storageDir, "render-jobs", `cl-${safeId}.json`);
    rmSync(targetPath, { force: true });
  } catch {
    // Ignore cleanup errors
  }
}

export function pruneExpiredRenderJobs(
  nowMs: number = Date.now(),
  storageDir: string = getDefaultStorageDir(),
): void {
  const jobsDir = path.join(storageDir, "render-jobs");
  if (!existsSync(jobsDir)) return;

  for (const name of readdirSync(jobsDir)) {
    if (!name.endsWith(".json")) continue;
    const fullPath = path.join(jobsDir, name);
    try {
      const raw = JSON.parse(readFileSync(fullPath, "utf8")) as {
        expiresAtMs?: number;
      };
      if (!raw.expiresAtMs || raw.expiresAtMs < nowMs) {
        rmSync(fullPath, { force: true });
      }
    } catch {
      rmSync(fullPath, { force: true });
    }
  }
}
