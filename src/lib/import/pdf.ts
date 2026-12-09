/**
 * PDF → plain text + largest-font name hint, using Mozilla's `pdfjs-dist`
 * legacy Node build. Groups positioned text items into reading-order lines,
 * detects two-column layouts (reading full-width top header, then left column,
 * then right column), and inserts blank lines on large vertical gaps so the
 * deterministic rules in `text.ts` see clear section and entry boundaries.
 */

import path from "node:path";
import { MAX_EXTRACTED_CHARS } from "./limits";
import { pathToFileURL } from "node:url";
import type { ImportWarning } from "./heuristics";
import {
  findDateRange,
  looksLikeLocation,
  looksLikePersonName,
  matchHeading,
  normalizeLine,
  stripBulletMarker,
} from "./heuristics";
import { ensurePdfJsNodeGlobals } from "./pdf-globals";

export { ensurePdfJsNodeGlobals } from "./pdf-globals";

export const PDF_MAX_BYTES = 5 * 1024 * 1024;
export const PDF_MAX_PAGES = 20;

export interface PositionedTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
}

export interface ExtractedPdfText {
  text: string;
  nameHint: string | null;
  /** Map from normalized line text (lowercase) to hyperlink URL extracted from PDF annotations. */
  lineLinks?: Record<string, string>;
  pageCount: number;
  warnings: ImportWarning[];
}

interface TextLine {
  y: number;
  minX: number;
  maxX: number;
  fontSize: number;
  text: string;
  /** Right-aligned location detached from a wide-gap single-column row (e.g. "Dhaka, Bangladesh"). */
  rightAlignedLocation?: string;
}

interface HorizontalSpan {
  y: number;
  startX: number;
  endX: number;
  fontSize: number;
  text: string;
}

const PAGE_NUMBER_RE =
  /^(?:page\s*)?\d{1,3}\s*(?:\/|of)\s*\d{1,3}$|^[-–—]\s*\d{1,3}\s*[-–—]$/i;
const PURE_BULLET_GLYPH_RE = /^[•●▪◆○◦■▫‣⁃·]$/;

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid] ?? 0;
  }
  return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

function itemEffectiveWidth(item: PositionedTextItem, size: number): number {
  if (item.width > 0) return item.width;
  if (PURE_BULLET_GLYPH_RE.test(item.str.trim())) return 0;
  return item.str.length * size * 0.35;
}

function groupItemsIntoRows(
  items: readonly PositionedTextItem[],
): PositionedTextItem[][] {
  const nonEmpty = items.filter((item) => item.str.trim().length > 0);
  if (nonEmpty.length === 0) return [];

  // Sort top-to-bottom (higher y first in PDF coordinate space), then left-to-right
  const sorted = [...nonEmpty].sort((a, b) => {
    if (Math.abs(b.y - a.y) > 2) return b.y - a.y;
    return a.x - b.x;
  });

  const rows: PositionedTextItem[][] = [];
  for (const item of sorted) {
    const lastRow = rows[rows.length - 1];
    if (!lastRow) {
      rows.push([item]);
      continue;
    }
    const rowY = lastRow[0]!.y;
    const rowFont = Math.max(
      ...lastRow.map((r) => r.fontSize),
      item.fontSize,
      8,
    );
    const tolerance = Math.max(2.5, rowFont * 0.45);
    if (Math.abs(item.y - rowY) <= tolerance) {
      lastRow.push(item);
    } else {
      rows.push([item]);
    }
  }

  return rows;
}

function joinRowItems(ordered: readonly PositionedTextItem[]): {
  text: string;
  minX: number;
  maxX: number;
  maxFont: number;
  avgY: number;
} {
  let joined = "";
  let prevEnd = Number.NEGATIVE_INFINITY;
  let maxFont = 0;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;

  for (const item of ordered) {
    const piece = item.str;
    const size = Math.max(item.fontSize, 8);
    maxFont = Math.max(maxFont, item.fontSize > 1 ? item.fontSize : size);
    minX = Math.min(minX, item.x);
    const width = itemEffectiveWidth(item, size);
    const itemEnd = item.x + width;
    maxX = Math.max(maxX, itemEnd);

    if (!joined) {
      joined = piece;
    } else {
      const gap = item.x - prevEnd;
      const prevWasBullet = PURE_BULLET_GLYPH_RE.test(joined.trim());
      const needsSpace =
        !/\s$/.test(joined) &&
        !/^\s/.test(piece) &&
        (prevWasBullet || gap > size * 0.12);
      joined += (needsSpace ? " " : "") + piece;
    }
    prevEnd = Math.max(prevEnd, itemEnd);
  }

  const avgY =
    ordered.reduce((sum, item) => sum + item.y, 0) / Math.max(1, ordered.length);

  return {
    text: joined.replace(/\s+/g, " ").trim(),
    minX,
    maxX,
    maxFont,
    avgY,
  };
}

function buildLinesFromItems(
  items: readonly PositionedTextItem[],
  pageWidth = 595,
  pageHeight = 842,
  detachRightLocations = false,
): TextLine[] {
  const rows = groupItemsIntoRows(items);
  const result: TextLine[] = [];

  for (const row of rows) {
    const ordered = [...row].sort((a, b) => a.x - b.x);
    const full = joinRowItems(ordered);
    if (!full.text) continue;

    // Strip bottom-margin page counters like "1 / 2" or "Page 1 of 2"
    if (
      pageHeight > 0 &&
      full.avgY < pageHeight * 0.08 &&
      PAGE_NUMBER_RE.test(full.text)
    ) {
      continue;
    }

    if (detachRightLocations && ordered.length >= 2) {
      // Find the widest horizontal gap on this row; if a short right-aligned
      // location (e.g. "Dhaka, Bangladesh") shares a y-row with bullet 1, CGPA,
      // or an institution name, detach it cleanly so it never pollutes the line.
      let widestGap = 0;
      let splitIdx = -1;
      let runningEnd = Number.NEGATIVE_INFINITY;
      for (let i = 0; i < ordered.length - 1; i += 1) {
        const cur = ordered[i]!;
        const next = ordered[i + 1]!;
        const curSize = Math.max(cur.fontSize, 8);
        runningEnd = Math.max(runningEnd, cur.x + itemEffectiveWidth(cur, curSize));
        const gap = next.x - runningEnd;
        if (gap > widestGap) {
          widestGap = gap;
          splitIdx = i + 1;
        }
      }

      if (splitIdx > 0 && widestGap >= 36) {
        const leftPart = joinRowItems(ordered.slice(0, splitIdx));
        const rightPart = joinRowItems(ordered.slice(splitIdx));
        if (
          leftPart.text.length > 0 &&
          rightPart.minX >= pageWidth * 0.62 &&
          !findDateRange(leftPart.text) &&
          looksLikeLocation(rightPart.text)
        ) {
          result.push({
            y: leftPart.avgY,
            minX: leftPart.minX,
            maxX: leftPart.maxX,
            fontSize: leftPart.maxFont,
            text: leftPart.text,
            rightAlignedLocation: rightPart.text,
          });
          continue;
        }
      }
    }

    result.push({
      y: full.avgY,
      minX: full.minX,
      maxX: full.maxX,
      fontSize: full.maxFont,
      text: full.text,
    });
  }

  return result;
}

function buildRowSpans(
  items: readonly PositionedTextItem[],
  pageHeight: number,
): HorizontalSpan[] {
  const rows = groupItemsIntoRows(items);
  const spans: HorizontalSpan[] = [];

  for (const row of rows) {
    const ordered = [...row].sort((a, b) => a.x - b.x);
    const full = joinRowItems(ordered);
    if (!full.text) continue;
    if (
      pageHeight > 0 &&
      full.avgY < pageHeight * 0.08 &&
      PAGE_NUMBER_RE.test(full.text)
    ) {
      continue;
    }

    let currentItems: PositionedTextItem[] = [];
    let currentEnd = Number.NEGATIVE_INFINITY;

    const flush = () => {
      if (currentItems.length === 0) return;
      const joined = joinRowItems(currentItems);
      if (joined.text) {
        spans.push({
          y: joined.avgY,
          startX: joined.minX,
          endX: joined.maxX,
          fontSize: joined.maxFont,
          text: joined.text,
        });
      }
      currentItems = [];
      currentEnd = Number.NEGATIVE_INFINITY;
    };

    for (const item of ordered) {
      const size = Math.max(item.fontSize, 8);
      const width = itemEffectiveWidth(item, size);
      if (currentItems.length === 0) {
        currentItems.push(item);
        currentEnd = item.x + width;
      } else {
        const gap = item.x - currentEnd;
        const gutterThreshold = Math.max(18, size * 1.8);
        if (gap > gutterThreshold) {
          flush();
          currentItems.push(item);
          currentEnd = item.x + width;
        } else {
          currentItems.push(item);
          currentEnd = Math.max(currentEnd, item.x + width);
        }
      }
    }
    flush();
  }

  return spans;
}

function linesToParagraphText(lines: readonly TextLine[]): string[] {
  if (lines.length === 0) return [];

  const steps: number[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const dy = lines[i - 1]!.y - lines[i]!.y;
    if (dy > 2 && dy < 40) {
      steps.push(dy);
    }
  }
  const typicalStep = steps.length > 0 ? median(steps) : 14;
  const paragraphGap = Math.max(typicalStep * 1.45, 16);

  const output: string[] = [];
  let activeBulletMinX: number | null = null;
  let activeBulletOutputIndex = -1;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    const dy = i > 0 ? lines[i - 1]!.y - line.y : 0;
    const isParagraphBreak = i > 0 && dy > paragraphGap;
    const stripped = stripBulletMarker(line.text);

    // Emit any detached right-aligned location right before the line it shared a y-row with,
    // so it lands immediately beneath the preceding date-range header line.
    if (line.rightAlignedLocation) {
      if (isParagraphBreak) {
        output.push("");
      }
      output.push(line.rightAlignedLocation);
      activeBulletMinX = null;
      activeBulletOutputIndex = -1;
    }

    // Join wrapped bullet continuation lines cleanly onto the active bullet
    const isWrappedBulletContinuation =
      !line.rightAlignedLocation &&
      !isParagraphBreak &&
      !stripped.bullet &&
      activeBulletMinX !== null &&
      activeBulletOutputIndex >= 0 &&
      line.minX >= activeBulletMinX - 4 &&
      line.minX <= activeBulletMinX + 20 &&
      !matchHeading(line.text) &&
      !findDateRange(line.text) &&
      !/\s*\|\s*/.test(line.text) &&
      !/^[^:]{2,40}:\s+/.test(line.text);

    if (isWrappedBulletContinuation) {
      const prevText = output[activeBulletOutputIndex] ?? "";
      output[activeBulletOutputIndex] = `${prevText} ${line.text}`.replace(/\s+/g, " ").trim();
      continue;
    }

    if (isParagraphBreak && !line.rightAlignedLocation) {
      output.push("");
    }

    output.push(line.text);
    if (stripped.bullet) {
      activeBulletMinX = line.minX;
      activeBulletOutputIndex = output.length - 1;
    } else {
      activeBulletMinX = null;
      activeBulletOutputIndex = -1;
    }
  }

  return output;
}

function detectTwoColumnSplitX(
  items: readonly PositionedTextItem[],
  pageWidth: number,
  pageHeight = 842,
): number | null {
  if (items.length < 10 || pageWidth < 250) return null;

  // Build line-level continuous spans so individual words/style runs inside a
  // normal single-column line are never mistaken for separate columns.
  const spans = buildRowSpans(items, pageHeight);
  if (spans.length < 8) return null;

  const minX = pageWidth * 0.28;
  const maxX = pageWidth * 0.68;
  const step = Math.max(8, pageWidth / 60);

  let bestX: number | null = null;
  let bestScore = 0;

  for (let candidateX = minX; candidateX <= maxX; candidateX += step) {
    let crossing = 0;
    const leftSpans: HorizontalSpan[] = [];
    const rightSpans: HorizontalSpan[] = [];
    const leftYs = new Set<number>();
    const rightYs = new Set<number>();

    for (const span of spans) {
      if (span.startX < candidateX - 6 && span.endX > candidateX + 6) {
        crossing += 1;
      } else if (span.endX <= candidateX + 6) {
        leftSpans.push(span);
        leftYs.add(Math.round(span.y / 14));
      } else if (span.startX >= candidateX - 6) {
        rightSpans.push(span);
        rightYs.add(Math.round(span.y / 14));
      }
    }

    const total = spans.length;
    const crossingRatio = crossing / total;
    if (crossingRatio > 0.16) continue;
    if (leftSpans.length < 4 || rightSpans.length < 4) continue;
    if (leftYs.size < 4 || rightYs.size < 4) continue;

    // Reject single-column resumes whose only right-side spans are short
    // right-aligned date ranges and city/country locations.
    const metaRightCount = rightSpans.filter(
      (s) => Boolean(findDateRange(s.text)) || looksLikeLocation(s.text),
    ).length;
    if (metaRightCount / rightSpans.length >= 0.5) continue;

    // Require genuine vertical overlap between both columns
    let overlapRows = 0;
    for (const yBucket of leftYs) {
      if (
        rightYs.has(yBucket) ||
        rightYs.has(yBucket - 1) ||
        rightYs.has(yBucket + 1)
      ) {
        overlapRows += 1;
      }
    }
    if (overlapRows < 3) continue;

    // Real two-column layouts have a consistent left margin for the right column
    // (whereas right-aligned metadata aligns on its right edge with scattered startX).
    const rightStartMedian = median(rightSpans.map((s) => s.startX));
    const alignedRightCount = rightSpans.filter(
      (s) => Math.abs(s.startX - rightStartMedian) <= 18,
    ).length;
    if (alignedRightCount / rightSpans.length < 0.6) continue;

    const score =
      overlapRows * 10 - crossing * 8 + Math.min(leftSpans.length, rightSpans.length);
    if (score > bestScore) {
      bestScore = score;
      bestX = candidateX;
    }
  }

  return bestX;
}

export function reconstructPageLines(
  items: readonly PositionedTextItem[],
  pageWidth: number,
  pageHeight = 842,
): {
  lines: string[];
  allLines: TextLine[];
} {
  const cleanItems = items.filter((item) => item.str.trim().length > 0);
  if (cleanItems.length === 0) {
    return { lines: [], allLines: [] };
  }

  const splitX = detectTwoColumnSplitX(cleanItems, pageWidth, pageHeight);
  if (splitX === null) {
    const lines = buildLinesFromItems(cleanItems, pageWidth, pageHeight, true);
    return {
      lines: linesToParagraphText(lines),
      allLines: lines,
    };
  }

  // Keep any full-width header items above the split intact before splitting columns
  const crossingItems = cleanItems.filter(
    (item) => item.x < splitX - 6 && item.x + Math.max(item.width, 4) > splitX + 6,
  );
  const topY = Math.max(...cleanItems.map((item) => item.y));
  const minY = Math.min(...cleanItems.map((item) => item.y));
  const pageSpanY = Math.max(1, topY - minY);
  const headerCutoffY =
    crossingItems.length > 0
      ? Math.min(
          ...crossingItems
            .filter((item) => item.y >= topY - pageSpanY * 0.28)
            .map((item) => item.y),
        ) - 4
      : Number.POSITIVE_INFINITY;

  const headerItems: PositionedTextItem[] = [];
  const leftItems: PositionedTextItem[] = [];
  const rightItems: PositionedTextItem[] = [];

  for (const item of cleanItems) {
    if (item.y >= headerCutoffY) {
      headerItems.push(item);
    } else if (item.x + Math.max(item.width, 4) / 2 < splitX) {
      leftItems.push(item);
    } else {
      rightItems.push(item);
    }
  }

  const headerLines = buildLinesFromItems(headerItems, pageWidth, pageHeight, false);
  const leftLines = buildLinesFromItems(leftItems, pageWidth, pageHeight, false);
  const rightLines = buildLinesFromItems(rightItems, pageWidth, pageHeight, false);

  const combined: string[] = [];
  if (headerLines.length > 0) {
    combined.push(...linesToParagraphText(headerLines), "");
  }
  if (leftLines.length > 0) {
    combined.push(...linesToParagraphText(leftLines), "");
  }
  if (rightLines.length > 0) {
    combined.push(...linesToParagraphText(rightLines));
  }

  return {
    lines: combined,
    allLines: [...headerLines, ...leftLines, ...rightLines],
  };
}

export function pickNameHintFromFirstPage(lines: readonly TextLine[]): string | null {
  if (lines.length === 0) return null;

  const bodyFont = median(lines.map((line) => line.fontSize));
  const topY = Math.max(...lines.map((line) => line.y));
  const minY = Math.min(...lines.map((line) => line.y));
  const topBandThreshold = topY - Math.max(120, (topY - minY) * 0.35);

  const candidates = lines
    .filter((line) => line.y >= topBandThreshold)
    .filter((line) => line.fontSize >= bodyFont * 1.2)
    .filter((line) => !matchHeading(line.text))
    .filter((line) => looksLikePersonName(line.text))
    .sort((a, b) => b.fontSize - a.fontSize || b.y - a.y);

  return candidates[0]?.text ?? null;
}

ensurePdfJsNodeGlobals();

let workerConfigured = false;

async function loadPdfJs() {
  ensurePdfJsNodeGlobals();
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (!workerConfigured) {
    const workerPath = path.join(
      process.cwd(),
      "node_modules",
      "pdfjs-dist",
      "legacy",
      "build",
      "pdf.worker.mjs",
    );
    pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;
    workerConfigured = true;
  }
  return pdfjs;
}

export async function extractPdfText(
  bytes: Uint8Array,
): Promise<ExtractedPdfText> {
  if (bytes.byteLength === 0) {
    return {
      text: "",
      nameHint: null,
      pageCount: 0,
      warnings: [{ code: "PDF_EMPTY", message: "The uploaded PDF file is empty." }],
    };
  }
  if (bytes.byteLength > PDF_MAX_BYTES) {
    return {
      text: "",
      nameHint: null,
      pageCount: 0,
      warnings: [
        { code: "FILE_TOO_LARGE", message: "The PDF file is larger than 5 MB." },
      ],
    };
  }

  try {
    const pdfjs = await loadPdfJs();
    const pdfjsRoot = path.join(process.cwd(), "node_modules", "pdfjs-dist");
    const toPosixDir = (dir: string) => `${dir.replace(/\\/g, "/").replace(/\/+$/, "")}/`;
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(bytes),
      cMapUrl: toPosixDir(path.join(pdfjsRoot, "cmaps")),
      cMapPacked: true,
      standardFontDataUrl: toPosixDir(path.join(pdfjsRoot, "standard_fonts")),
      useSystemFonts: true,
      disableFontFace: true,
      verbosity: 0,
    });

    const pdfDoc = await loadingTask.promise;
    const warnings: ImportWarning[] = [];
    const totalPages = pdfDoc.numPages;
    const pagesToRead = Math.min(totalPages, PDF_MAX_PAGES);

    if (totalPages > PDF_MAX_PAGES) {
      warnings.push({
        code: "PDF_TRUNCATED",
        message: `Only the first ${PDF_MAX_PAGES} of ${totalPages} pages were read.`,
      });
    }

    const pageBlocks: string[] = [];
    const lineLinks: Record<string, string> = {};
    let nameHint: string | null = null;

    for (let pageNumber = 1; pageNumber <= pagesToRead; pageNumber += 1) {
      const page = await pdfDoc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const textContent = await page.getTextContent();
      if (textContent.items.length > 20_000) throw new Error("PDF text item limit exceeded");

      const positioned: PositionedTextItem[] = [];
      for (const rawItem of textContent.items) {
        if (!("str" in rawItem)) continue;
        const transform = rawItem.transform;
        const scaleX = Number(transform[0] ?? 0);
        const skewY = Number(transform[1] ?? 0);
        const fontSize =
          Math.hypot(scaleX, skewY) ||
          (typeof rawItem.height === "number" ? rawItem.height : 10);
        positioned.push({
          str: rawItem.str,
          x: Number(transform[4] ?? 0),
          y: Number(transform[5] ?? 0),
          width: typeof rawItem.width === "number" ? rawItem.width : 0,
          fontSize,
        });
      }

      const { lines, allLines } = reconstructPageLines(
        positioned,
        viewport.width,
        viewport.height,
      );
      if (pageNumber === 1) {
        nameHint = pickNameHintFromFirstPage(allLines);
      }

      // Extract clickable http(s) hyperlink annotations and map them to matching text lines
      try {
        const annotations = (await page.getAnnotations()) as Array<{
          url?: unknown;
          rect?: unknown;
        }>;
        for (const ann of annotations) {
          if (typeof ann.url !== "string" || !/^https?:\/\//i.test(ann.url)) {
            continue;
          }
          if (!Array.isArray(ann.rect) || ann.rect.length < 4) continue;
          const x1 = Number(ann.rect[0] ?? 0);
          const y1 = Number(ann.rect[1] ?? 0);
          const x2 = Number(ann.rect[2] ?? 0);
          const y2 = Number(ann.rect[3] ?? 0);
          const url = ann.url.trim();
          if (url.length > 500) continue;

          const matchedLine = allLines.find(
            (line) =>
              line.y >= y1 - 6 &&
              line.y <= y2 + 6 &&
              line.maxX >= x1 - 4 &&
              line.minX <= x2 + 4,
          );
          if (!matchedLine) continue;

          const fullKey = normalizeLine(matchedLine.text).toLowerCase();
          if (fullKey && !lineLinks[fullKey]) {
            lineLinks[fullKey] = url;
          }
          // Also index by title before any date range or "|" separator so
          // section builders can look up by cleaned entry header.
          const dateRange = findDateRange(matchedLine.text);
          if (dateRange) {
            const beforeDate = normalizeLine(
              matchedLine.text.slice(0, dateRange.from),
            ).toLowerCase();
            if (beforeDate && !lineLinks[beforeDate]) {
              lineLinks[beforeDate] = url;
            }
          }
          const pipeIdx = matchedLine.text.indexOf("|");
          if (pipeIdx > 0) {
            const beforePipe = normalizeLine(
              matchedLine.text.slice(0, pipeIdx),
            ).toLowerCase();
            if (beforePipe && !lineLinks[beforePipe]) {
              lineLinks[beforePipe] = url;
            }
          }
        }
      } catch {
        // Annotations are optional metadata; ignore extraction errors
      }

      const pageText = lines
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      if (pageText) {
        pageBlocks.push(pageText);
        if (pageBlocks.reduce((n, block) => n + block.length, 0) > MAX_EXTRACTED_CHARS) throw new Error("PDF text limit exceeded");
      }
    }

    await loadingTask.destroy();

    const text = pageBlocks.join("\n\n").trim();
    if (!text) {
      warnings.push({
        code: "PDF_NO_TEXT",
        message:
          "No selectable text was found in this PDF. It may be a scanned image; paste your resume text instead or export a text-based PDF.",
      });
    }

    return {
      text,
      nameHint,
      lineLinks: Object.keys(lineLinks).length > 0 ? lineLinks : undefined,
      pageCount: totalPages,
      warnings,
    };
  } catch {
    return {
      text: "",
      nameHint: null,
      pageCount: 0,
      warnings: [
        {
          code: "PDF_UNREADABLE",
          message: "The PDF file could not be read within the document limits. Try a text-based PDF or paste the resume text.",
        },
      ],
    };
  }
}
