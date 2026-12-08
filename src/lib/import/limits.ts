import { inflateRawSync } from "node:zlib";
export const MAX_EXTRACTED_CHARS = 200_000;
export const MAX_DOCX_EXPANDED_BYTES = 20 * 1024 * 1024;

/** Verify real expansion, rather than trusting attacker-controlled ZIP size fields. No files are written. */
export function validateDocxArchive(input: Uint8Array): void {
  const bytes = Buffer.from(input);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) {
    if (bytes.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new Error("Invalid DOCX archive");
  const count = bytes.readUInt16LE(end + 10);
  const offset = bytes.readUInt32LE(end + 16);
  if (count > 2000 || bytes.readUInt16LE(end + 4) !== 0 || bytes.readUInt16LE(end + 6) !== 0) throw new Error("DOCX archive limit exceeded");
  let cursor = offset;
  let total = 0;
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > end || bytes.readUInt32LE(cursor) !== 0x02014b50) throw new Error("Invalid DOCX directory");
    const flags = bytes.readUInt16LE(cursor + 8);
    const method = bytes.readUInt16LE(cursor + 10);
    const compressed = bytes.readUInt32LE(cursor + 20);
    const expanded = bytes.readUInt32LE(cursor + 24);
    const local = bytes.readUInt32LE(cursor + 42);
    if ((flags & 1) || ![0, 8].includes(method) || expanded > MAX_DOCX_EXPANDED_BYTES - total || local + 30 > bytes.length || bytes.readUInt32LE(local) !== 0x04034b50) throw new Error("DOCX expansion limit exceeded");
    const data = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    if (data + compressed > bytes.length) throw new Error("Invalid DOCX entry");
    const content = bytes.subarray(data, data + compressed);
    const actual = method === 8 ? inflateRawSync(content, { maxOutputLength: Math.max(1, MAX_DOCX_EXPANDED_BYTES - total) }).length : content.length;
    if (actual !== expanded) throw new Error("Invalid DOCX expanded size");
    total += actual;
    if (total > MAX_DOCX_EXPANDED_BYTES) throw new Error("DOCX expansion limit exceeded");
    cursor += 46 + bytes.readUInt16LE(cursor + 28) + bytes.readUInt16LE(cursor + 30) + bytes.readUInt16LE(cursor + 32);
  }
}
