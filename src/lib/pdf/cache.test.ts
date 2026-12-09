import { mkdtempSync, rmSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { CvDocument } from "@/lib/cv/schema";
import { resolveTemplateStyle } from "@/lib/cv/templates";
import {
  PDF_RENDERER_VERSION,
  computePdfCacheKey,
  deleteCachedPdfByKey,
  deleteEphemeralRenderJob,
  loadEphemeralRenderJob,
  pruneExpiredRenderJobs,
  readCachedPdf,
  saveEphemeralRenderJob,
  writeCachedPdf,
  prunePdfStorage,
  PDF_RETENTION_MS,
} from "./cache";

const sampleDoc: CvDocument = {
  schemaVersion: 1,
  basics: {
    fullName: "Elena Vance",
    headline: "Staff Backend Engineer",
    email: "elena@example.com",
    links: [{ label: "GitHub", url: "https://github.com/elenavance" }],
  },
  sections: [
    {
      id: "sec-exp",
      type: "experience",
      title: "Experience",
      entries: [
        {
          id: "exp-1",
          company: "Northstar Cloud",
          role: "Staff Engineer",
          startDate: "2022-03",
          isCurrent: true,
          bullets: ["Cut queue latency by 45% across 12 services."],
        },
      ],
    },
  ],
};

describe("PDF cache hashing and ephemeral render job storage", () => {
  const tempDirs: string[] = [];

  function makeTempStorage(): string {
    const dir = mkdtempSync(path.join(os.tmpdir(), "easycv-pdf-cache-"));
    tempDirs.push(dir);
    return dir;
  }

  it("isolates identical content by tenant and enforces TTL, disk budget and legacy invalidation", () => {
    const input = { document: sampleDoc, templateId: "classic-clean", style: resolveTemplateStyle("classic-clean") };
    expect(computePdfCacheKey({ ...input, userId: "one" })).not.toBe(computePdfCacheKey({ ...input, userId: "two" }));
    const dir = makeTempStorage();
    const now = Date.now();
    mkdirSync(path.join(dir, "backups")); writeFileSync(path.join(dir, "backups", "fixture.dump"), "do not remove");
    const metadata = { pageCount: 1, rendererVersion: PDF_RENDERER_VERSION, createdAt: new Date(now).toISOString() };
    writeCachedPdf("expired", new Uint8Array(20), { ...metadata, createdAt: new Date(now - PDF_RETENTION_MS).toISOString() }, dir);
    writeCachedPdf("legacy", new Uint8Array(20), { ...metadata, rendererVersion: "1.0.0" }, dir);
    writeCachedPdf("old", new Uint8Array(200), { ...metadata, createdAt: new Date(now - 1000).toISOString() }, dir);
    writeCachedPdf("new", new Uint8Array(20), metadata, dir);
    const removed = prunePdfStorage({ storageDir: dir, now, budgetBytes: 180 });
    expect(removed).toEqual(expect.arrayContaining(["expired", "legacy", "old"]));
    expect(readCachedPdf("new", dir)).not.toBeNull();
    expect(readCachedPdf("expired", dir)).toBeNull();
    expect(existsSync(path.join(dir, "backups", "fixture.dump"))).toBe(true);
  });

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) rmSync(dir, { recursive: true, force: true });
    }
  });

  it("computes deterministic SHA-256 cache keys sensitive to content, template, style, and renderer version", () => {
    const baseStyle = resolveTemplateStyle("classic-clean");
    const reorderedStyle = {
      showPageNumbers: baseStyle.showPageNumbers,
      accentColor: baseStyle.accentColor,
      pageSize: baseStyle.pageSize,
      marginHorizontalMm: baseStyle.marginHorizontalMm,
      marginVerticalMm: baseStyle.marginVerticalMm,
      headerAlignment: baseStyle.headerAlignment,
      headingStyle: baseStyle.headingStyle,
      secondaryBackground: baseStyle.secondaryBackground,
      lineHeight: baseStyle.lineHeight,
      baseFontSizePt: baseStyle.baseFontSizePt,
      headingFont: baseStyle.headingFont,
      bodyFont: baseStyle.bodyFont,
    };

    const keyA = computePdfCacheKey({
      document: sampleDoc,
      templateId: "classic-clean",
      style: baseStyle,
    });
    const keyB = computePdfCacheKey({
      document: sampleDoc,
      templateId: "classic-clean",
      style: reorderedStyle,
    });
    expect(keyA).toBe(keyB);
    expect(keyA).toMatch(/^[a-f0-9]{64}$/);

    const diffTemplateKey = computePdfCacheKey({
      document: sampleDoc,
      templateId: "harbor-rail",
      style: baseStyle,
    });
    const diffStyleKey = computePdfCacheKey({
      document: sampleDoc,
      templateId: "classic-clean",
      style: { ...baseStyle, pageSize: "Letter" },
    });
    const diffVersionKey = computePdfCacheKey({
      document: sampleDoc,
      templateId: "classic-clean",
      style: baseStyle,
      rendererVersion: "future-fixture-version",
    });

    expect(diffTemplateKey).not.toBe(keyA);
    expect(diffStyleKey).not.toBe(keyA);
    expect(diffVersionKey).not.toBe(keyA);
  });

  it("writes and reads cached PDF bytes and metadata atomically", () => {
    const dir = makeTempStorage();
    const cacheKey = "a".repeat(64);
    const bytes = new TextEncoder().encode("%PDF-1.7 mock content");

    expect(readCachedPdf(cacheKey, dir)).toBeNull();

    const storedPath = writeCachedPdf(
      cacheKey,
      bytes,
      {
        pageCount: 2,
        rendererVersion: PDF_RENDERER_VERSION,
        createdAt: new Date().toISOString(),
      },
      dir,
    );

    const hit = readCachedPdf(cacheKey, dir);
    expect(hit).not.toBeNull();
    expect(hit?.storagePath).toBe(storedPath);
    expect(hit?.metadata.pageCount).toBe(2);
    expect(new TextDecoder().decode(hit?.pdfBytes)).toBe(
      "%PDF-1.7 mock content",
    );

    deleteCachedPdfByKey(cacheKey, dir);
    expect(readCachedPdf(cacheKey, dir)).toBeNull();
  });

  it("stores, loads, expires, prunes, and deletes ephemeral render jobs", () => {
    const dir = makeTempStorage();
    const now = 1_750_000_000_000;

    saveEphemeralRenderJob(
      {
        renderId: "job-valid",
        document: sampleDoc,
        templateId: "classic-clean",
        expiresAtMs: now + 60_000,
      },
      dir,
    );
    saveEphemeralRenderJob(
      {
        renderId: "job-expired",
        document: sampleDoc,
        templateId: "classic-clean",
        expiresAtMs: now - 1,
      },
      dir,
    );

    expect(loadEphemeralRenderJob("job-valid", now, dir)?.templateId).toBe(
      "classic-clean",
    );
    expect(loadEphemeralRenderJob("job-expired", now, dir)).toBeNull();
    expect(loadEphemeralRenderJob("../traversal", now, dir)).toBeNull();

    pruneExpiredRenderJobs(now + 120_000, dir);
    expect(loadEphemeralRenderJob("job-valid", now + 120_000, dir)).toBeNull();

    saveEphemeralRenderJob(
      {
        renderId: "job-cleanup",
        document: sampleDoc,
        templateId: "alder-serif",
        expiresAtMs: now + 60_000,
      },
      dir,
    );
    deleteEphemeralRenderJob("job-cleanup", dir);
    expect(loadEphemeralRenderJob("job-cleanup", now, dir)).toBeNull();
  });
});
