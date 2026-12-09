/**
 * DOCX → plain text. Mammoth reads the document XML and returns the visible
 * text; paragraphs become blank-line separated blocks so the heading, entry
 * and project rules in `text.ts` can see the structure.
 */

import mammoth from "mammoth";
import { MAX_EXTRACTED_CHARS, validateDocxArchive } from "./limits";
import type { ImportWarning } from "./heuristics";

export const DOCX_MAX_BYTES = 5 * 1024 * 1024;

export interface ExtractedDocxText {
  text: string;
  warnings: ImportWarning[];
}

export async function extractDocxText(bytes: Uint8Array): Promise<ExtractedDocxText> {
  if (bytes.byteLength === 0) {
    return {
      text: "",
      warnings: [{ code: "DOCX_EMPTY", message: "The uploaded file is empty." }],
    };
  }
  if (bytes.byteLength > DOCX_MAX_BYTES) {
    return {
      text: "",
      warnings: [{ code: "FILE_TOO_LARGE", message: "The file is larger than 5 MB." }],
    };
  }

  try {
    validateDocxArchive(bytes);
    const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    if (result.value.length > MAX_EXTRACTED_CHARS) throw new Error("Document text exceeds 200,000 characters");
    // Mammoth joins paragraphs with newlines and list items with newlines too;
    // normalize to one paragraph per block so bullets and headings stand alone.
    const text = result.value
      .split(/\r?\n/)
      .map((line) => line.replace(/\s+$/g, ""))
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    const warnings: ImportWarning[] = [];
    for (const message of result.messages) {
      if (message.type === "warning") {
        warnings.push({ code: "DOCX_PARTIAL", message: `Part of the document could not be read: ${message.message}` });
      }
    }
    if (!text) {
      warnings.push({ code: "DOCX_NO_TEXT", message: "The document contains no readable text." });
    }
    return { text, warnings };
  } catch {
    return {
      text: "",
      warnings: [
        {
          code: "DOCX_UNREADABLE",
          message: "The DOCX file could not be read within the document limits. Try a smaller document or paste the resume text.",
        },
      ],
    };
  }
}
