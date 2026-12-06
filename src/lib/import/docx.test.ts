import { describe, expect, it } from "vitest";
import { DOCX_MAX_BYTES, extractDocxText } from "./docx";
import { parseResumeFile } from "./index";

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buf) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Build a minimal valid uncompressed (STORE) ZIP archive in pure Node so tests
 * can synthesize genuine `.docx` OOXML files without extra dependencies.
 */
function buildStoredZip(files: ReadonlyArray<{ name: string; content: string }>): Uint8Array {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, "utf8");
    const dataBuf = Buffer.from(file.content, "utf8");
    const checksum = crc32(dataBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8); // method 0 = STORE
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return new Uint8Array(Buffer.concat([...localParts, centralDir, eocd]));
}

function buildMinimalDocx(paragraphs: readonly string[]): Uint8Array {
  const xmlParagraphs = paragraphs
    .map(
      (line) =>
        `<w:p><w:r><w:t>${line
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")}</w:t></w:r></w:p>`,
    )
    .join("");

  return buildStoredZip([
    {
      name: "[Content_Types].xml",
      content:
        '<?xml version="1.0" encoding="UTF-8"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        "</Types>",
    },
    {
      name: "_rels/.rels",
      content:
        '<?xml version="1.0" encoding="UTF-8"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
        "</Relationships>",
    },
    {
      name: "word/document.xml",
      content:
        '<?xml version="1.0" encoding="UTF-8"?>' +
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
        `<w:body>${xmlParagraphs}</w:body></w:document>`,
    },
  ]);
}

describe("DOCX resume extraction and parsing", () => {
  it("extracts text from a valid .docx and parses basics, experience, education, and skills", async () => {
    const docxBytes = buildMinimalDocx([
      "Devon Morales",
      "Staff Backend Engineer",
      "devon.morales@example.com | +1 415 555 0182 | Austin, TX",
      "Experience",
      "Staff Backend Engineer — Horizon Payments | Jan 2022 - Present",
      "- Reduced settlement API latency by 44% across 10 PostgreSQL services.",
      "Education",
      "B.S. Computer Science — University of Texas at Austin | 2015 - 2019",
      "Skills",
      "TypeScript, PostgreSQL, Go, Docker, Kubernetes",
    ]);

    const extracted = await extractDocxText(docxBytes);
    expect(extracted.warnings).toEqual([]);
    expect(extracted.text).toContain("Devon Morales");
    expect(extracted.text).toContain("Horizon Payments");

    const parsed = await parseResumeFile({
      sourceType: "docx",
      bytes: docxBytes,
      fileName: "devon-morales.docx",
    });
    expect(parsed.document.basics.fullName).toBe("Devon Morales");
    expect(parsed.document.basics.email).toBe("devon.morales@example.com");
    expect(parsed.document.sections.some((s) => s.type === "experience")).toBe(true);
    expect(parsed.document.sections.some((s) => s.type === "education")).toBe(true);
    expect(parsed.document.sections.some((s) => s.type === "skills")).toBe(true);
  });

  it("warns cleanly on empty, oversized, or corrupt .docx payloads", async () => {
    const empty = await extractDocxText(new Uint8Array());
    expect(empty.warnings[0]?.code).toBe("DOCX_EMPTY");

    const huge = await extractDocxText(new Uint8Array(DOCX_MAX_BYTES + 1));
    expect(huge.warnings[0]?.code).toBe("FILE_TOO_LARGE");

    const corrupt = await extractDocxText(
      new TextEncoder().encode("not a zip archive at all"),
    );
    expect(corrupt.warnings[0]?.code).toBe("DOCX_UNREADABLE");
  });
});
