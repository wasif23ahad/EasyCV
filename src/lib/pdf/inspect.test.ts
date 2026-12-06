import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { inspectPdf } from "./inspect";

function buildMinimalSyntheticPdf(pages: readonly string[]): Uint8Array {
  const cmapText = [
    "/CIDInit /ProcSet findresource begin",
    "12 dict begin",
    "begincmap",
    "1 begincodespacerange",
    "<0000> <FFFF>",
    "endcodespacerange",
    "4 beginbfchar",
    "<0001> <0041>",
    "<0002> <0064>",
    "<0003> <0061>",
    "<0004> <0020>",
    "endbfchar",
    "1 beginbfrange",
    "<0010> <0012> <0031>",
    "endbfrange",
    "endcmap",
    "end",
    "end",
  ].join("\n");

  const cmapCompressed = deflateSync(Buffer.from(cmapText, "latin1"));

  const chunks: Buffer[] = [Buffer.from("%PDF-1.7\n", "latin1")];
  const offsets = new Map<number, number>();
  let bytePos = chunks[0]!.length;

  const pushObj = (id: number, dict: string, stream?: Buffer) => {
    offsets.set(id, bytePos);
    const header = Buffer.from(`${id} 0 obj\n${dict}`, "latin1");
    chunks.push(header);
    bytePos += header.length;

    if (stream) {
      const sStart = Buffer.from("\nstream\n", "latin1");
      const sEnd = Buffer.from("\nendstream", "latin1");
      chunks.push(sStart, stream, sEnd);
      bytePos += sStart.length + stream.length + sEnd.length;
    }

    const footer = Buffer.from("\nendobj\n", "latin1");
    chunks.push(footer);
    bytePos += footer.length;
  };

  // Obj 1: Catalog, Obj 2: Pages, Obj 3: Font, Obj 4: ToUnicode CMap
  const pageObjIds = pages.map((_, idx) => 5 + idx * 2);
  pushObj(1, "<</Type /Catalog /Pages 2 0 R>>");
  pushObj(
    2,
    `<</Type /Pages /Count ${pages.length} /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}]>>`,
  );
  pushObj(
    3,
    "<</Type /Font /Subtype /Type0 /Encoding /Identity-H /ToUnicode 4 0 R>>",
  );
  pushObj(
    4,
    `<</Filter /FlateDecode /Length ${cmapCompressed.length}>>`,
    cmapCompressed,
  );

  pages.forEach((contentStream, idx) => {
    const pageId = 5 + idx * 2;
    const contentId = pageId + 1;
    const compressed = deflateSync(Buffer.from(contentStream, "latin1"));
    pushObj(
      pageId,
      `<</Type /Page /Parent 2 0 R /Resources <</Font <</F1 3 0 R>>>> /Contents ${contentId} 0 R>>`,
    );
    pushObj(
      contentId,
      `<</Filter /FlateDecode /Length ${compressed.length}>>`,
      compressed,
    );
  });

  const totalObjects = 5 + pages.length * 2;
  const xrefStart = bytePos;
  const xrefLines = [`xref`, `0 ${totalObjects}`, `0000000000 65535 f `];
  for (let id = 1; id < totalObjects; id += 1) {
    const off = String(offsets.get(id) ?? 0).padStart(10, "0");
    xrefLines.push(`${off} 00000 n `);
  }
  const trailer = [
    ...xrefLines,
    "trailer",
    `<</Size ${totalObjects} /Root 1 0 R>>`,
    "startxref",
    String(xrefStart),
    "%%EOF",
    "",
  ].join("\n");

  chunks.push(Buffer.from(trailer, "latin1"));
  return new Uint8Array(Buffer.concat(chunks));
}

describe("inspectPdf CMap and content stream extraction", () => {
  it("counts pages via /Pages tree and decodes FlateDecode CMap glyphs in reading order", () => {
    const pdf = buildMinimalSyntheticPdf([
      "BT /F1 12 Tf 1 0 0 1 36 750 Tm <00010002> Tj 14 0 Td <000300040010> Tj ET",
      "BT /F1 12 Tf 1 0 0 1 36 750 Tm (\\000\\001\\000\\002\\000\\003\\000\\004\\000\\022) Tj ET",
    ]);

    const result = inspectPdf(pdf);
    expect(result.pageCount).toBe(2);
    expect(result.pageTexts).toEqual(["Ada 1", "Ada 3"]);
    expect(result.extractedText).toBe("Ada 1\n\nAda 3");
  });
});
