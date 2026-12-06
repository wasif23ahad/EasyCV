import { createHmac, timingSafeEqual } from "node:crypto";

export const RENDER_TOKEN_TTL_MS = 2 * 60 * 1000;

function computeSignature(
  renderId: string,
  expiresAtMs: number,
  secret: string,
): string {
  return createHmac("sha256", secret)
    .update(`cv-render:${renderId}:${expiresAtMs}`)
    .digest("hex");
}

export function signRenderToken(
  renderId: string,
  secret: string,
  nowMs: number = Date.now(),
  ttlMs: number = RENDER_TOKEN_TTL_MS,
): string {
  const expiresAtMs = nowMs + ttlMs;
  const sig = computeSignature(renderId, expiresAtMs, secret);
  return `${expiresAtMs}.${sig}`;
}

export function verifyRenderToken(
  renderId: string,
  token: string | null | undefined,
  secret: string,
  nowMs: number = Date.now(),
): boolean {
  if (!renderId || !token || !secret) return false;
  const dotIndex = token.indexOf(".");
  if (dotIndex <= 0 || dotIndex === token.length - 1) return false;

  const expiresRaw = token.slice(0, dotIndex);
  const providedHex = token.slice(dotIndex + 1);
  if (!/^\d+$/.test(expiresRaw) || !/^[0-9a-f]{64}$/i.test(providedHex)) {
    return false;
  }

  const expiresAtMs = Number(expiresRaw);
  if (!Number.isSafeInteger(expiresAtMs) || expiresAtMs < nowMs) {
    return false;
  }

  const expectedHex = computeSignature(renderId, expiresAtMs, secret);
  const providedBuf = Buffer.from(providedHex.toLowerCase(), "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (providedBuf.length !== expectedBuf.length) return false;

  return timingSafeEqual(providedBuf, expectedBuf);
}
