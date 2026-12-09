import { expect, test, type APIRequestContext } from "@playwright/test";
import { createEmptyCvDocument } from "../../src/lib/cv/schema";
import { renderPdf } from "../../src/lib/pdf/render";
import { computePdfCacheKey, getDefaultStorageDir, readCachedPdf } from "../../src/lib/pdf/cache";
import { resolveTemplateStyle } from "../../src/lib/cv/templates";
import { deleteUserAccount } from "../../src/lib/mcp/queries";
import { db } from "../../src/lib/db";
import { pdfRender } from "../../src/lib/db/schema";
import { eq } from "drizzle-orm";

async function account(request: APIRequestContext) {
  const response = await request.post("/api/auth/sign-up/email", { data: { name: "PDF Fixture", email: `pdf-${Date.now()}-${Math.random().toString(36).slice(2)}@easycv.local`, password: "Fixture-Password-2026!" } });
  expect(response.ok()).toBe(true);
  return (await response.json()).user.id as string;
}
const document = { ...createEmptyCvDocument(), basics: { fullName: "Identical PDF Fixture", email: "fixture@example.com", links: [] } };

test("identical documents have independent tenant ownership and downloads", async ({ playwright, baseURL }) => {
  const one = await playwright.request.newContext({ baseURL });
  const two = await playwright.request.newContext({ baseURL });
  const oneId = await account(one), twoId = await account(two);
  try {
    const first = await renderPdf({ userId: oneId, document, templateId: "classic-clean", baseUrl: baseURL });
    const second = await renderPdf({ userId: twoId, document, templateId: "classic-clean", baseUrl: baseURL });
    expect(first.cacheKey).not.toBe(second.cacheKey);
    expect((await one.get(`/api/pdf/${first.cacheKey}`)).status()).toBe(200);
    expect((await two.get(`/api/pdf/${second.cacheKey}`)).status()).toBe(200);
    expect((await one.get(`/api/pdf/${second.cacheKey}`)).status()).toBe(404);
    expect((await two.get(`/api/pdf/${first.cacheKey}`)).status()).toBe(404);
    await deleteUserAccount(oneId);
    expect(readCachedPdf(first.cacheKey)).toBeNull();
    expect(readCachedPdf(second.cacheKey)).not.toBeNull();
  } finally {
    await deleteUserAccount(oneId); await deleteUserAccount(twoId);
    await one.dispose(); await two.dispose();
  }
});

test("an account deletion fences a late worker response before any cache publication", async ({ request, baseURL }) => {
  const userId = await account(request);
  const previousFetch = globalThis.fetch;
  let arrived!: () => void, release!: () => void;
  const started = new Promise<void>((r) => { arrived = r; });
  const gate = new Promise<void>((r) => { release = r; });
  globalThis.fetch = async (input, init) => {
    if (String(input) === `${process.env.DOCUMENT_WORKER_URL}/job`) {
      arrived(); await gate;
      return Response.json({ pdf: Buffer.from("%PDF-1.7\nfixture\n%%EOF").toString("base64"), pageCount: 1 });
    }
    return previousFetch(input, init);
  };
  const key = computePdfCacheKey({ userId, document, templateId: "classic-clean", style: resolveTemplateStyle("classic-clean") });
  try {
    const rendering = renderPdf({ userId, document, templateId: "classic-clean", baseUrl: baseURL, bypassCache: true });
    const rejected = expect(rendering).rejects.toMatchObject({ code: "account_deleted" });
    await started;
    await deleteUserAccount(userId);
    release(); await rejected;
    expect(readCachedPdf(key, getDefaultStorageDir())).toBeNull();
    expect(await db.select().from(pdfRender).where(eq(pdfRender.userId, userId))).toHaveLength(0);
  } finally { release(); globalThis.fetch = previousFetch; await deleteUserAccount(userId); }
});
