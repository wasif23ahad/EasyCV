import { lt, ne, or, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { pdfRender } from "@/lib/db/schema";
import { PDF_RENDERER_VERSION, PDF_RETENTION_MS, prunePdfStorage } from "./cache";

export async function cleanPdfCaches(): Promise<void> {
  const removed = prunePdfStorage();
  await db.delete(pdfRender).where(or(lt(pdfRender.createdAt, new Date(Date.now() - PDF_RETENTION_MS)), ne(pdfRender.rendererVersion, PDF_RENDERER_VERSION), ...(removed.length ? [inArray(pdfRender.cacheKey, removed)] : [])));
}
export function startPdfMaintenance(): void {
  const state = globalThis as typeof globalThis & { easycvMaintenance?: ReturnType<typeof setInterval> };
  if (state.easycvMaintenance) return;
  const clean = () => { void cleanPdfCaches().catch(() => console.error("[maintenance] PDF cleanup failed; retry scheduled")); };
  clean();
  state.easycvMaintenance = setInterval(clean, PDF_RETENTION_MS);
  state.easycvMaintenance.unref();
}
