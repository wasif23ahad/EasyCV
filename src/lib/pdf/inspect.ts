import { inflateSync } from "node:zlib";

export interface PdfInspection {
  pageCount: number;
  extractedText: string;
  pageTexts: string[];
}

interface PdfRawObject {
  id: number;
  dictText: string;
  streamBytes: Buffer | null;
}

function collectObjectOffsetsFromXref(
  latin: string,
): Array<{ id: number; offset: number }> {
  const startXrefMatch = /startxref\s+(\d+)\s+%%EOF/.exec(latin);
  if (!startXrefMatch?.[1]) return [];
  const xrefOffset = Number(startXrefMatch[1]);
  if (!Number.isFinite(xrefOffset) || xrefOffset <= 0 || xrefOffset >= latin.length) {
    return [];
  }

  const tail = latin.slice(xrefOffset);
  if (!tail.startsWith("xref")) return [];

  const trailerIdx = tail.indexOf("trailer");
  const xrefBody = trailerIdx >= 0 ? tail.slice(4, trailerIdx) : tail.slice(4);
  const lines = xrefBody
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const entries: Array<{ id: number; offset: number }> = [];
  let currentObjId = 0;

  for (const line of lines) {
    const subHeader = /^(\d+)\s+(\d+)$/.exec(line);
    if (subHeader?.[1]) {
      currentObjId = Number(subHeader[1]);
      continue;
    }

    const entryMatch = /^(\d{10})\s+\d{5}\s+([nf])$/.exec(line);
    if (entryMatch?.[1] && entryMatch[2]) {
      if (entryMatch[2] === "n") {
        const offset = Number(entryMatch[1]);
        if (offset > 0) {
          entries.push({ id: currentObjId, offset });
        }
      }
      currentObjId += 1;
    }
  }

  return entries.sort((a, b) => a.offset - b.offset);
}

function resolveDirectOrIndirectLength(
  dictText: string,
  rawBodies: ReadonlyMap<number, string>,
): number | null {
  const indirectMatch = /\/Length\s+(\d+)\s+\d+\s+R\b/.exec(dictText);
  if (indirectMatch?.[1]) {
    const targetBody = rawBodies.get(Number(indirectMatch[1]))?.trim();
    if (targetBody && /^\d+$/.test(targetBody)) {
      return Number(targetBody);
    }
  }

  const directMatch = /\/Length\s+(\d+)\b/.exec(dictText);
  if (directMatch?.[1]) {
    return Number(directMatch[1]);
  }

  return null;
}

function parsePdfObjects(pdfBuffer: Buffer): Map<number, PdfRawObject> {
  const objects = new Map<number, PdfRawObject>();
  const latin = pdfBuffer.toString("latin1");

  const starts: Array<{ id: number; headerEnd: number; matchStart: number }> = [];
  const xrefEntries = collectObjectOffsetsFromXref(latin);

  if (xrefEntries.length > 0) {
    for (const entry of xrefEntries) {
      const slice = latin.slice(entry.offset, entry.offset + 48);
      const headerMatch = /^(\d+)\s+\d+\s+obj\b/.exec(slice);
      if (headerMatch) {
        starts.push({
          id: Number(headerMatch[1]),
          matchStart: entry.offset,
          headerEnd: entry.offset + headerMatch[0].length,
        });
      }
    }
  }

  if (starts.length === 0) {
    const objHeaderRe = /(?:^|[\r\n])(\d+)\s+\d+\s+obj\b/g;
    for (const match of latin.matchAll(objHeaderRe)) {
      const id = Number(match[1]);
      const matchStart = match.index ?? 0;
      const headerEnd = matchStart + match[0].length;
      starts.push({ id, headerEnd, matchStart });
    }
  }

  const rawBodies = new Map<number, string>();
  const spans: Array<{ id: number; bodyByteStart: number; bodyLatin: string }> = [];

  for (let i = 0; i < starts.length; i += 1) {
    const current = starts[i];
    if (!current) continue;
    const nextStart = starts[i + 1]?.matchStart ?? latin.length;
    const slice = latin.slice(current.headerEnd, nextStart);
    const endObjIdx = slice.lastIndexOf("endobj");
    const bodyLatin = endObjIdx >= 0 ? slice.slice(0, endObjIdx) : slice;
    rawBodies.set(current.id, bodyLatin);
    spans.push({
      id: current.id,
      bodyByteStart: current.headerEnd,
      bodyLatin,
    });
  }

  for (const span of spans) {
    const streamKeywordMatch = /stream(?:\r\n|\n)/.exec(span.bodyLatin);
    if (!streamKeywordMatch) {
      objects.set(span.id, {
        id: span.id,
        dictText: span.bodyLatin,
        streamBytes: null,
      });
      continue;
    }

    const streamHeaderOffset = streamKeywordMatch.index;
    const dictText = span.bodyLatin.slice(0, streamHeaderOffset);
    const dataOffsetInBody = streamHeaderOffset + streamKeywordMatch[0].length;
    const declaredLength = resolveDirectOrIndirectLength(dictText, rawBodies);

    let rawBytes: Buffer;
    if (
      declaredLength !== null &&
      declaredLength >= 0 &&
      span.bodyByteStart + dataOffsetInBody + declaredLength <= pdfBuffer.length
    ) {
      rawBytes = pdfBuffer.subarray(
        span.bodyByteStart + dataOffsetInBody,
        span.bodyByteStart + dataOffsetInBody + declaredLength,
      );
    } else {
      const endStreamIdx = span.bodyLatin.lastIndexOf("endstream");
      if (endStreamIdx < dataOffsetInBody) {
        objects.set(span.id, {
          id: span.id,
          dictText,
          streamBytes: null,
        });
        continue;
      }
      let dataEndInBody = endStreamIdx;
      if (
        span.bodyLatin[dataEndInBody - 2] === "\r" &&
        span.bodyLatin[dataEndInBody - 1] === "\n"
      ) {
        dataEndInBody -= 2;
      } else if (
        span.bodyLatin[dataEndInBody - 1] === "\n" ||
        span.bodyLatin[dataEndInBody - 1] === "\r"
      ) {
        dataEndInBody -= 1;
      }
      rawBytes = pdfBuffer.subarray(
        span.bodyByteStart + dataOffsetInBody,
        span.bodyByteStart + dataEndInBody,
      );
    }

    let decoded: Buffer = rawBytes;
    if (/\/Filter\s*(?:\[\s*)?\/FlateDecode\b/.test(dictText)) {
      try {
        decoded = inflateSync(rawBytes);
      } catch {
        decoded = rawBytes;
      }
    }

    objects.set(span.id, {
      id: span.id,
      dictText,
      streamBytes: decoded,
    });
  }

  return objects;
}

function normalizePresentationLigatures(input: string): string {
  return input
    .replace(/\uFB00/g, "ff")
    .replace(/\uFB01/g, "fi")
    .replace(/\uFB02/g, "fl")
    .replace(/\uFB03/g, "ffi")
    .replace(/\uFB04/g, "ffl");
}

function decodeUtf16BeHex(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  if (clean.length === 0) return "";
  if (clean.length === 2) {
    return normalizePresentationLigatures(
      String.fromCharCode(parseInt(clean, 16)),
    );
  }
  const codeUnits: number[] = [];
  for (let i = 0; i + 3 < clean.length; i += 4) {
    codeUnits.push(parseInt(clean.slice(i, i + 4), 16));
  }
  return normalizePresentationLigatures(String.fromCharCode(...codeUnits));
}

interface CMapTable {
  codeByteWidth: 1 | 2;
  glyphToUnicode: Map<number, string>;
}

function parseToUnicodeCMap(cmapText: string): CMapTable {
  const glyphToUnicode = new Map<number, string>();
  let codeByteWidth: 1 | 2 = 2;

  const csRangeMatch = /begincodespacerange[\s\S]*?<([0-9A-Fa-f]+)>/.exec(
    cmapText,
  );
  if (csRangeMatch?.[1] && csRangeMatch[1].length <= 2) {
    codeByteWidth = 1;
  }

  for (const blockMatch of cmapText.matchAll(
    /beginbfchar([\s\S]*?)endbfchar/g,
  )) {
    const body = blockMatch[1] ?? "";
    for (const pair of body.matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      const srcHex = pair[1];
      const dstHex = pair[2];
      if (!srcHex || !dstHex) continue;
      if (srcHex.length <= 2) codeByteWidth = 1;
      glyphToUnicode.set(parseInt(srcHex, 16), decodeUtf16BeHex(dstHex));
    }
  }

  for (const rangeBlock of cmapText.matchAll(
    /beginbfrange([\s\S]*?)endbfrange/g,
  )) {
    const body = rangeBlock[1] ?? "";
    for (const line of body.matchAll(
      /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([\s\S]*?)\])/g,
    )) {
      const startHex = line[1];
      const endHex = line[2];
      const startTargetHex = line[3];
      const arrayBody = line[4];
      if (!startHex || !endHex) continue;
      if (startHex.length <= 2) codeByteWidth = 1;

      const startCode = parseInt(startHex, 16);
      const endCode = parseInt(endHex, 16);

      if (startTargetHex) {
        const baseStr = decodeUtf16BeHex(startTargetHex);
        const baseCodePoint = baseStr.codePointAt(0) ?? 0;
        for (let code = startCode; code <= endCode; code += 1) {
          glyphToUnicode.set(
            code,
            normalizePresentationLigatures(
              String.fromCodePoint(baseCodePoint + (code - startCode)),
            ),
          );
        }
      } else if (arrayBody !== undefined) {
        const targets = Array.from(
          arrayBody.matchAll(/<([0-9A-Fa-f]+)>/g),
          (m) => m[1] ?? "",
        );
        for (let offset = 0; offset <= endCode - startCode; offset += 1) {
          const targetHex = targets[offset];
          if (targetHex) {
            glyphToUnicode.set(
              startCode + offset,
              decodeUtf16BeHex(targetHex),
            );
          }
        }
      }
    }
  }

  return { codeByteWidth, glyphToUnicode };
}

function decodeBytesWithCMap(bytes: Uint8Array, cmap?: CMapTable): string {
  if (bytes.length === 0) return "";
  if (!cmap || cmap.glyphToUnicode.size === 0) {
    return Buffer.from(bytes).toString("latin1");
  }

  if (cmap.codeByteWidth === 1) {
    let out = "";
    for (const byte of bytes) {
      const mapped = cmap.glyphToUnicode.get(byte);
      if (mapped !== undefined) {
        out += mapped;
      } else if (byte >= 32 && byte <= 126) {
        out += String.fromCharCode(byte);
      }
    }
    return out;
  }

  let out = "";
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const hi = bytes[i] ?? 0;
    const lo = bytes[i + 1] ?? 0;
    const code = (hi << 8) | lo;
    const mapped = cmap.glyphToUnicode.get(code);
    if (mapped !== undefined) {
      out += mapped;
    } else if (code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    }
  }
  return out;
}

function parsePdfLiteralStringBytes(inner: string): Uint8Array {
  const bytes: number[] = [];
  let i = 0;
  while (i < inner.length) {
    const ch = inner[i]!;
    if (ch !== "\\") {
      bytes.push(ch.charCodeAt(0) & 0xff);
      i += 1;
      continue;
    }

    i += 1;
    if (i >= inner.length) break;
    const esc = inner[i]!;

    if (esc === "n") {
      bytes.push(0x0a);
      i += 1;
    } else if (esc === "r") {
      bytes.push(0x0d);
      i += 1;
    } else if (esc === "t") {
      bytes.push(0x09);
      i += 1;
    } else if (esc === "b") {
      bytes.push(0x08);
      i += 1;
    } else if (esc === "f") {
      bytes.push(0x0c);
      i += 1;
    } else if (esc === "(") {
      bytes.push(0x28);
      i += 1;
    } else if (esc === ")") {
      bytes.push(0x29);
      i += 1;
    } else if (esc === "\\") {
      bytes.push(0x5c);
      i += 1;
    } else if (esc === "\r") {
      i += 1;
      if (inner[i] === "\n") i += 1;
    } else if (esc === "\n") {
      i += 1;
    } else if (esc >= "0" && esc <= "7") {
      let oct = esc;
      i += 1;
      for (let k = 0; k < 2 && i < inner.length; k += 1) {
        const next = inner[i]!;
        if (next >= "0" && next <= "7") {
          oct += next;
          i += 1;
        } else {
          break;
        }
      }
      bytes.push(parseInt(oct, 8) & 0xff);
    } else {
      bytes.push(esc.charCodeAt(0) & 0xff);
      i += 1;
    }
  }

  return new Uint8Array(bytes);
}

function decodeStringOperand(operand: string, cmap?: CMapTable): string {
  const trimmed = operand.trim();
  if (trimmed.startsWith("<") && trimmed.endsWith(">")) {
    const clean = trimmed.slice(1, -1).replace(/\s+/g, "");
    if (!clean) return "";
    const padded = clean.length % 2 === 1 ? `${clean}0` : clean;
    return decodeBytesWithCMap(Buffer.from(padded, "hex"), cmap);
  }
  if (trimmed.startsWith("(") && trimmed.endsWith(")")) {
    return decodeBytesWithCMap(
      parsePdfLiteralStringBytes(trimmed.slice(1, -1)),
      cmap,
    );
  }
  return "";
}

function readBalancedLiteral(src: string, startIndex: number): {
  token: string;
  nextIndex: number;
} {
  let depth = 0;
  let i = startIndex;
  while (i < src.length) {
    const ch = src[i]!;
    if (ch === "\\") {
      i += 2;
      continue;
    }
    if (ch === "(") {
      depth += 1;
    } else if (ch === ")") {
      depth -= 1;
      if (depth === 0) {
        return {
          token: src.slice(startIndex, i + 1),
          nextIndex: i + 1,
        };
      }
    }
    i += 1;
  }
  return { token: src.slice(startIndex), nextIndex: src.length };
}

function tokenizeContentStream(src: string): string[] {
  const tokens: string[] = [];
  let i = 0;

  while (i < src.length) {
    const ch = src[i]!;

    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (ch === "%") {
      while (i < src.length && src[i] !== "\n" && src[i] !== "\r") i += 1;
      continue;
    }

    if (ch === "(") {
      const lit = readBalancedLiteral(src, i);
      tokens.push(lit.token);
      i = lit.nextIndex;
      continue;
    }

    if (ch === "<") {
      if (src[i + 1] === "<") {
        tokens.push("<<");
        i += 2;
        continue;
      }
      const closeIdx = src.indexOf(">", i + 1);
      if (closeIdx === -1) break;
      tokens.push(src.slice(i, closeIdx + 1));
      i = closeIdx + 1;
      continue;
    }

    if (ch === ">" && src[i + 1] === ">") {
      tokens.push(">>");
      i += 2;
      continue;
    }

    if (ch === "[") {
      let depth = 1;
      let j = i + 1;
      while (j < src.length && depth > 0) {
        const c = src[j]!;
        if (c === "(") {
          j = readBalancedLiteral(src, j).nextIndex;
          continue;
        }
        if (c === "[") depth += 1;
        else if (c === "]") depth -= 1;
        j += 1;
      }
      tokens.push(src.slice(i, j));
      i = j;
      continue;
    }

    if (ch === "/") {
      let j = i + 1;
      while (j < src.length && !/[\s()<>[\]{}/%]/.test(src[j]!)) j += 1;
      tokens.push(src.slice(i, j));
      i = j;
      continue;
    }

    let j = i;
    while (j < src.length && !/[\s()<>[\]{}/%]/.test(src[j]!)) j += 1;
    tokens.push(src.slice(i, j));
    i = j;
  }

  return tokens;
}

function extractTextFromContentStream(
  contentLatin: string,
  pageFonts: ReadonlyMap<string, CMapTable>,
): string {
  let activeFont: CMapTable | undefined;
  let activeFontSize = 11;
  let lastLineY: number | null = null;
  let lineOriginX = 0;
  let cursorX = 0;
  const chunks: string[] = [];

  const tokens = tokenizeContentStream(contentLatin);
  const operandStack: string[] = [];

  const endsWithWhitespace = (): boolean => {
    const last = chunks[chunks.length - 1];
    return !last || /\s$/.test(last);
  };

  for (const tok of tokens) {
    if (tok === "BT") {
      operandStack.length = 0;
      continue;
    }

    if (tok === "ET") {
      operandStack.length = 0;
      continue;
    }

    if (tok === "Tf") {
      const sizeStr = operandStack.pop();
      const fontNameTok = operandStack.pop();
      if (fontNameTok?.startsWith("/")) {
        activeFont = pageFonts.get(fontNameTok.slice(1));
      }
      const parsedSize = Number(sizeStr);
      if (Number.isFinite(parsedSize) && parsedSize > 0) {
        activeFontSize = parsedSize;
      }
      operandStack.length = 0;
      continue;
    }

    if (tok === "Td" || tok === "TD") {
      const dy = Number(operandStack.pop() ?? 0);
      const dx = Number(operandStack.pop() ?? 0);
      lineOriginX += dx;
      if (Math.abs(dy) > 1.5) {
        if (!endsWithWhitespace()) chunks.push("\n");
        if (lastLineY !== null) lastLineY += dy;
      }
      cursorX = lineOriginX;
      operandStack.length = 0;
      continue;
    }

    if (tok === "Tm") {
      const f = Number(operandStack.pop() ?? 0);
      const e = Number(operandStack.pop() ?? 0);
      operandStack.length = 0;

      if (lastLineY !== null && Math.abs(f - lastLineY) > 2) {
        if (!endsWithWhitespace()) chunks.push("\n");
      } else if (
        lastLineY !== null &&
        e - cursorX > activeFontSize * 0.5 &&
        !endsWithWhitespace()
      ) {
        chunks.push(" ");
      }

      lastLineY = f;
      lineOriginX = e;
      cursorX = e;
      continue;
    }

    if (tok === "T*") {
      if (!endsWithWhitespace()) chunks.push("\n");
      operandStack.length = 0;
      continue;
    }

    if (tok === "Tj" || tok === "'") {
      if (tok === "'" && !endsWithWhitespace()) chunks.push("\n");
      const strTok = operandStack.pop();
      if (strTok) {
        const decoded = decodeStringOperand(strTok, activeFont);
        chunks.push(decoded);
        cursorX += decoded.length * activeFontSize * 0.48;
      }
      operandStack.length = 0;
      continue;
    }

    if (tok === "TJ") {
      const arrTok = operandStack.pop();
      if (arrTok?.startsWith("[") && arrTok.endsWith("]")) {
        const innerTokens = tokenizeContentStream(arrTok.slice(1, -1));
        for (const item of innerTokens) {
          if (item.startsWith("<") || item.startsWith("(")) {
            const decoded = decodeStringOperand(item, activeFont);
            chunks.push(decoded);
            cursorX += decoded.length * activeFontSize * 0.48;
          } else {
            const kern = Number(item);
            if (Number.isFinite(kern) && kern <= -180 && !endsWithWhitespace()) {
              chunks.push(" ");
            }
          }
        }
      }
      operandStack.length = 0;
      continue;
    }

    // Any non-operand PDF operator resets the operand stack so arguments don't accumulate across graphics ops
    if (/^[A-Za-z*'"]+$/.test(tok) && tok !== "true" && tok !== "false" && tok !== "null") {
      operandStack.length = 0;
      continue;
    }

    operandStack.push(tok);
  }

  return chunks
    .join("")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function resolveFontMapsForDict(
  dictText: string,
  objects: ReadonlyMap<number, PdfRawObject>,
): Map<string, CMapTable> {
  const fontMap = new Map<string, CMapTable>();

  let effectiveText = dictText;
  const resRef = /\/Resources\s+(\d+)\s+\d+\s+R\b/.exec(dictText);
  if (resRef?.[1]) {
    const resObj = objects.get(Number(resRef[1]));
    if (resObj) {
      effectiveText += "\n" + resObj.dictText;
    }
  }

  const fontDictRef = /\/Font\s+(\d+)\s+\d+\s+R\b/.exec(effectiveText);
  if (fontDictRef?.[1]) {
    const fObj = objects.get(Number(fontDictRef[1]));
    if (fObj) {
      effectiveText += "\n" + fObj.dictText;
    }
  }

  for (const fontBinding of effectiveText.matchAll(
    /\/([A-Za-z0-9_.+-]+)\s+(\d+)\s+\d+\s+R\b/g,
  )) {
    const localName = fontBinding[1];
    const fontObjId = Number(fontBinding[2]);
    if (!localName || !Number.isFinite(fontObjId)) continue;
    const fontObj = objects.get(fontObjId);
    if (!fontObj || !/\/Type\s*\/Font\b/.test(fontObj.dictText)) continue;

    const toUnicodeRef = /\/ToUnicode\s+(\d+)\s+\d+\s+R\b/.exec(
      fontObj.dictText,
    );
    if (!toUnicodeRef?.[1]) continue;
    const cmapObj = objects.get(Number(toUnicodeRef[1]));
    if (!cmapObj?.streamBytes) continue;

    fontMap.set(
      localName,
      parseToUnicodeCMap(cmapObj.streamBytes.toString("latin1")),
    );
  }

  return fontMap;
}

function collectOrderedPageObjectIds(
  objects: ReadonlyMap<number, PdfRawObject>,
): number[] {
  let rootPagesId: number | null = null;
  for (const obj of objects.values()) {
    const catalogPages =
      /\/Type\s*\/Catalog[\s\S]*?\/Pages\s+(\d+)\s+\d+\s+R\b/.exec(
        obj.dictText,
      );
    if (catalogPages?.[1]) {
      rootPagesId = Number(catalogPages[1]);
      break;
    }
  }

  const visited = new Set<number>();
  const orderedLeafPages: number[] = [];

  function walkNode(id: number): void {
    if (visited.has(id)) return;
    visited.add(id);
    const obj = objects.get(id);
    if (!obj) return;

    if (/\/Type\s*\/Pages\b/.test(obj.dictText)) {
      const kidsMatch = /\/Kids\s*\[([\s\S]*?)\]/.exec(obj.dictText);
      if (kidsMatch?.[1]) {
        for (const ref of kidsMatch[1].matchAll(/(\d+)\s+\d+\s+R\b/g)) {
          if (ref[1]) walkNode(Number(ref[1]));
        }
      }
    } else if (/\/Type\s*\/Page\b(?!s)/.test(obj.dictText)) {
      orderedLeafPages.push(id);
    }
  }

  if (rootPagesId !== null) {
    walkNode(rootPagesId);
  }

  if (orderedLeafPages.length > 0) {
    return orderedLeafPages;
  }

  for (const obj of objects.values()) {
    if (/\/Type\s*\/Page\b(?!s)/.test(obj.dictText)) {
      orderedLeafPages.push(obj.id);
    }
  }
  return orderedLeafPages;
}

function collectPageContentStreamIds(dictText: string): number[] {
  const arrayMatch = /\/Contents\s*\[([\s\S]*?)\]/.exec(dictText);
  if (arrayMatch?.[1]) {
    return Array.from(arrayMatch[1].matchAll(/(\d+)\s+\d+\s+R\b/g), (m) =>
      Number(m[1]),
    ).filter(Number.isFinite);
  }

  const singleMatch = /\/Contents\s+(\d+)\s+\d+\s+R\b/.exec(dictText);
  if (singleMatch?.[1]) {
    return [Number(singleMatch[1])];
  }
  return [];
}

export function inspectPdf(pdfBytes: Uint8Array): PdfInspection {
  const buf = Buffer.from(pdfBytes);
  const objects = parsePdfObjects(buf);
  const pageIds = collectOrderedPageObjectIds(objects);

  const globalFonts = new Map<string, CMapTable>();
  for (const obj of objects.values()) {
    for (const [k, v] of resolveFontMapsForDict(obj.dictText, objects)) {
      if (!globalFonts.has(k)) globalFonts.set(k, v);
    }
  }

  const pageTexts: string[] = [];

  for (const pageId of pageIds) {
    const pageObj = objects.get(pageId);
    if (!pageObj) continue;

    const pageFonts = new Map<string, CMapTable>(globalFonts);
    for (const [k, v] of resolveFontMapsForDict(pageObj.dictText, objects)) {
      pageFonts.set(k, v);
    }

    const contentIds = collectPageContentStreamIds(pageObj.dictText);
    const combinedContent = contentIds
      .map((cid) => objects.get(cid)?.streamBytes?.toString("latin1") ?? "")
      .join("\n");

    pageTexts.push(extractTextFromContentStream(combinedContent, pageFonts));
  }

  return {
    pageCount: pageIds.length,
    extractedText: pageTexts.filter(Boolean).join("\n\n"),
    pageTexts,
  };
}
