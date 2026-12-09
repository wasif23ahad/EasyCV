import { createHash, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
  statSync,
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

export const PDF_RENDERER_VERSION = "2.0.0" as const;
export const PDF_RETENTION_MS = 24 * 60 * 60 * 1000;
export const PDF_DISK_BUDGET_BYTES = 1024 * 1024 * 1024;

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
  userId?: string;
  document: CvDocument;
  templateId: string;
  style: TemplateDefaultStyle;
  rendererVersion?: string;
}

export function computePdfCacheKey(input: PdfCacheKeyInput): string {
  const canonical = stableSerialize({
    owner: input.userId ?? "anonymous",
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
    if (meta.rendererVersion !== PDF_RENDERER_VERSION || !Number.isFinite(Date.parse(meta.createdAt)) || Date.parse(meta.createdAt) + PDF_RETENTION_MS <= Date.now()) return null;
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
  userId?: string;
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
    owner: input.userId ?? "anonymous",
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

/** Only derived PDF/job directories are touched; backups and CV documents are excluded. */
export function prunePdfStorage(options: { storageDir?: string; now?: number; retentionMs?: number; budgetBytes?: number } = {}): string[] {
  const storageDir = options.storageDir ?? getDefaultStorageDir();
  const now = options.now ?? Date.now();
  const retention = options.retentionMs ?? PDF_RETENTION_MS;
  const budget = options.budgetBytes ?? PDF_DISK_BUDGET_BYTES;
  const directory = path.join(storageDir, "pdfs");
  const removed: string[] = [];
  if (!existsSync(directory)) return removed;
  const entries: Array<{ key: string; size: number; createdAt: number }> = [];
  for (const name of readdirSync(directory)) {
    const match = /^([a-zA-Z0-9_-]{1,128})\.pdf$/.exec(name);
    if (!match) {
      // Remove interrupted atomic writes after their maximum job lifetime.
      if (/\.tmp\.[a-f0-9-]+$/.test(name)) {
        const file = path.join(directory, name);
        if (statSync(file).mtimeMs < now - RENDER_TOKEN_TTL_MS) rmSync(file, { force: true });
      }
      continue;
    }
    const key = match[1]!;
    try {
      const metaPath = path.join(directory, `${key}.meta.json`);
      const meta = JSON.parse(readFileSync(metaPath, "utf8")) as CachedPdfMetadata;
      const createdAt = Date.parse(meta.createdAt);
      if (!Number.isFinite(createdAt) || createdAt + retention <= now || meta.rendererVersion !== PDF_RENDERER_VERSION) throw new Error("expired");
      entries.push({ key, createdAt, size: statSync(path.join(directory, name)).size + statSync(metaPath).size });
    } catch { deleteCachedPdfByKey(key, storageDir); removed.push(key); }
  }
  let size = entries.reduce((total, entry) => total + entry.size, 0);
  for (const entry of entries.sort((a, b) => a.createdAt - b.createdAt)) {
    if (size <= budget) break;
    deleteCachedPdfByKey(entry.key, storageDir); removed.push(entry.key); size -= entry.size;
  }
  // Orphan metadata cannot accumulate if a process died between file writes.
  for (const name of readdirSync(directory)) {
    const match = /^([a-zA-Z0-9_-]{1,128})\.meta\.json$/.exec(name);
    if (match && !existsSync(path.join(directory, `${match[1]}.pdf`))) rmSync(path.join(directory, name), { force: true });
  }
  pruneExpiredRenderJobs(now, storageDir);
  return removed;
}
