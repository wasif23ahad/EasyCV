import type { ImportWarning } from "./heuristics";
import { MAX_EXTRACTED_CHARS } from "./limits";
import { extractDocxText } from "./docx";
import { extractPdfText } from "./pdf";
import { parseResumeText, type ResumeParseResult } from "./text";

export * from "./heuristics";
export * from "./text";
export * from "./docx";
export * from "./pdf";

export type ImportSourceType = "pdf" | "docx" | "paste";

export interface ParseResumeFileInput {
  sourceType: ImportSourceType;
  bytes?: Uint8Array;
  text?: string;
  fileName?: string | null;
}

export interface ParsedResumeImport extends ResumeParseResult {
  sourceType: ImportSourceType;
  fileName: string | null;
  extractedText: string;
  pageCount?: number;
}

export async function parseResumeFile(
  input: ParseResumeFileInput,
): Promise<ParsedResumeImport> {
  let extractedText = "";
  let nameHint: string | null = null;
  let lineLinks: Record<string, string> | undefined;
  let pageCount: number | undefined;
  const extractorWarnings: ImportWarning[] = [];

  if (input.sourceType === "paste") {
    extractedText = (input.text ?? "").trim();
  } else if (input.sourceType === "docx") {
    const docx = await extractDocxText(input.bytes ?? new Uint8Array());
    extractedText = docx.text;
    extractorWarnings.push(...docx.warnings);
  } else if (input.sourceType === "pdf") {
    const pdf = await extractPdfText(input.bytes ?? new Uint8Array());
    extractedText = pdf.text;
    nameHint = pdf.nameHint;
    lineLinks = pdf.lineLinks;
    pageCount = pdf.pageCount;
    extractorWarnings.push(...pdf.warnings);
  }

  if (extractedText.length > MAX_EXTRACTED_CHARS) throw new Error("Document text exceeds 200,000 characters");
  const parsed = parseResumeText(extractedText, { nameHint, lineLinks });
  const combinedWarnings: ImportWarning[] = [...extractorWarnings];
  const seenCodes = new Set(extractorWarnings.map((w) => w.code));
  for (const warning of parsed.warnings) {
    // Avoid stacking redundant NO_TEXT when the extractor already explained why
    if (
      warning.code === "NO_TEXT" &&
      (seenCodes.has("PDF_NO_TEXT") ||
        seenCodes.has("PDF_EMPTY") ||
        seenCodes.has("PDF_UNREADABLE") ||
        seenCodes.has("DOCX_NO_TEXT") ||
        seenCodes.has("DOCX_EMPTY") ||
        seenCodes.has("DOCX_UNREADABLE") ||
        seenCodes.has("FILE_TOO_LARGE"))
    ) {
      continue;
    }
    combinedWarnings.push(warning);
  }

  return {
    sourceType: input.sourceType,
    fileName: input.fileName ?? null,
    extractedText,
    pageCount,
    document: parsed.document,
    warnings: combinedWarnings,
    stats: parsed.stats,
  };
}
