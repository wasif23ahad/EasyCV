import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { validateDocxArchive, MAX_DOCX_EXPANDED_BYTES } from "./limits";

function zip(declared: number, payload: Buffer) {
  const compressed = deflateRawSync(payload);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(8, 8);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50); central.writeUInt16LE(8, 10); central.writeUInt32LE(compressed.length, 20); central.writeUInt32LE(declared, 24);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1, 10); end.writeUInt32LE(local.length + compressed.length, 16);
  return Buffer.concat([local, compressed, central, end]);
}
describe("DOCX expansion limits", () => {
  it("checks actual decompression and rejects dishonest ZIP metadata and expansion bombs", () => {
    expect(() => validateDocxArchive(zip(20, Buffer.alloc(20)))).not.toThrow();
    expect(() => validateDocxArchive(zip(1, Buffer.alloc(100)))).toThrow();
    expect(() => validateDocxArchive(zip(MAX_DOCX_EXPANDED_BYTES + 1, Buffer.from("x")))).toThrow();
    expect(() => validateDocxArchive(zip(1, Buffer.alloc(MAX_DOCX_EXPANDED_BYTES + 1)))).toThrow();
  });
});
