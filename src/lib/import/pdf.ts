/**
 * PDF → plain text + largest-font name hint, using Mozilla's `pdfjs-dist`
 * legacy Node build. Groups positioned text items into reading-order lines,
 * detects two-column layouts (reading full-width top header, then left column,
 * then right column), and inserts blank lines on large vertical gaps so the
 * deterministic rules in `text.ts` see clear section and entry boundaries.
 */

import path from "node:path";
import { pathToFileURL } from "node:url";
import type { ImportWarning } from "./heuristics";
import { looksLikePersonName, matchHeading } from "./heuristics";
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
  pageCount: number;
  warnings: ImportWarning[];
}

interface TextLine {
  y: number;
  minX: number;
  maxX: number;
  fontSize: number;
  text: string;
}

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid] ?? 0;
  }
  return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

function buildLinesFromItems(items: readonly PositionedTextItem[]): TextLine[] {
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
    const rowFont = Math.max(lastRow[0]!.fontSize, item.fontSize, 8);
    const tolerance = Math.max(2.5, rowFont * 0.45);
    if (Math.abs(item.y - rowY) <= tolerance) {
      lastRow.push(item);
    } else {
      rows.push([item]);
    }
  }

  return rows
    .map((row) => {
      const ordered = [...row].sort((a, b) => a.x - b.x);
      let joined = "";
      let prevEnd = 0;
      let maxFont = 0;
      let minX = Number.POSITIVE_INFINITY;
      let maxX = Number.NEGATIVE_INFINITY;

      for (const item of ordered) {
        const piece = item.str;
        const size = Math.max(item.fontSize, 8);
        maxFont = Math.max(maxFont, size);
        minX = Math.min(minX, item.x);
        const itemEnd = item.x + Math.max(item.width, piece.length * size * 0.35);
        maxX = Math.max(maxX, itemEnd);

        if (!joined) {
          joined = piece;
        } else {
          const gap = item.x - prevEnd;
          const needsSpace =
            !/\s$/.test(joined) &&
            !/^\s/.test(piece) &&
            gap > size * 0.2;
          joined += (needsSpace ? " " : "") + piece;
        }
        prevEnd = Math.max(prevEnd, itemEnd);
      }

      const avgY =
        ordered.reduce((sum, item) => sum + item.y, 0) / ordered.length;
      return {
        y: avgY,
        minX,
        maxX,
        fontSize: maxFont,
        text: joined.replace(/\s+/g, " ").trim(),
      };
    })
    .filter((line) => line.text.length > 0);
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
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    if (i > 0) {
      const dy = lines[i - 1]!.y - line.y;
      if (dy > paragraphGap) {
        output.push("");
      }
    }
    output.push(line.text);
  }
  return output;
}

function detectTwoColumnSplitX(
  items: readonly PositionedTextItem[],
  pageWidth: number,
): number | null {
  if (items.length < 10 || pageWidth < 250) return null;

  const minX = pageWidth * 0.28;
  const maxX = pageWidth * 0.68;
  const step = Math.max(8, pageWidth / 60);

  let bestX: number | null = null;
  let bestScore = 0;

  for (let candidateX = minX; candidateX <= maxX; candidateX += step) {
    let crossing = 0;
    let leftCount = 0;
    let rightCount = 0;
    const leftYs = new Set<number>();
    const rightYs = new Set<number>();

    for (const item of items) {
      const start = item.x;
      const end = item.x + Math.max(item.width, 4);
      if (start < candidateX - 6 && end > candidateX + 6) {
        crossing += 1;
      } else if (end <= candidateX + 6) {
        leftCount += 1;
        leftYs.add(Math.round(item.y / 12));
      } else if (start >= candidateX - 6) {
        rightCount += 1;
        rightYs.add(Math.round(item.y / 12));
      }
    }

    const total = items.length;
    const crossingRatio = crossing / total;
    if (crossingRatio > 0.22) continue;
    if (leftCount < 4 || rightCount < 4) continue;
    if (leftYs.size < 4 || rightYs.size < 4) continue;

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

    const score =
      overlapRows * 10 - crossing * 6 + Math.min(leftCount, rightCount);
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
): {
  lines: string[];
  allLines: TextLine[];
} {
  const cleanItems = items.filter((item) => item.str.trim().length > 0);
  if (cleanItems.length === 0) {
    return { lines: [], allLines: [] };
  }

  const splitX = detectTwoColumnSplitX(cleanItems, pageWidth);
  if (splitX === null) {
    const lines = buildLinesFromItems(cleanItems);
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

  const headerLines = buildLinesFromItems(headerItems);
  const leftLines = buildLinesFromItems(leftItems);
  const rightLines = buildLinesFromItems(rightItems);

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
    let nameHint: string | null = null;

    for (let pageNumber = 1; pageNumber <= pagesToRead; pageNumber += 1) {
      const page = await pdfDoc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const textContent = await page.getTextContent();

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
      );
      if (pageNumber === 1) {
        nameHint = pickNameHintFromFirstPage(allLines);
      }

      const pageText = lines
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      if (pageText) {
        pageBlocks.push(pageText);
      }
    }

    await pdfDoc.destroy();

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
      pageCount: totalPages,
      warnings,
    };
  } catch (error) {
    return {
      text: "",
      nameHint: null,
      pageCount: 0,
      warnings: [
        {
          code: "PDF_UNREADABLE",
          message: `The PDF file could not be read: ${error instanceof Error ? error.message : "unknown error"}.`,
        },
      ],
    };
  }
}
