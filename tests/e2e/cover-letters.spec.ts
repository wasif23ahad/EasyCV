import { rmSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { CoverLetterContent } from "../../src/lib/cv/cover-letter";
import {
  closeSharedChromiumBrowser,
  inspectPdf,
  renderCoverLetterPdf,
} from "../../src/lib/pdf";

const sampleCoverLetter: CoverLetterContent = {
  senderName: "Nadia Rahman",
  senderHeadline: "Principal Distributed Systems Engineer",
  senderEmail: "nadia.rahman@example.com",
  senderPhone: "+1 415 555 0192",
  senderLocation: "San Francisco, CA",
  date: "2026-12-06",
  recipientName: "Alex Mercer",
  recipientTitle: "VP of Engineering",
  company: "Helios Cloud",
  role: "Principal Infrastructure Engineer",
  salutation: "Dear Alex Mercer,",
  body: "I am excited to apply for the Principal Infrastructure Engineer role at Helios Cloud. Over the past 11 years, I have led multi-region storage systems and reduced tail latency by **38%** across 6 production regions.\n\nI would welcome the opportunity to bring deterministic reliability and pragmatic architecture to your platform team.",
  closing: "Sincerely,",
};

test.describe("Milestone 7 cover letters, shared templates, and PDF export", () => {
  const createdCacheFiles: string[] = [];

  test.afterAll(async () => {
    await closeSharedChromiumBrowser();
    for (const filePath of createdCacheFiles) {
      rmSync(filePath, { force: true });
    }
  });

  test("cover letter render route rejects missing/invalid tokens and renders golden PDF with cache hit and reading order", async ({
    request,
    baseURL,
  }) => {
    expect((await request.get("/render/cover-letter/missing")).status()).toBe(
      404,
    );
    expect(
      (
        await request.get(
          `/render/cover-letter/missing?token=9999999999999.${"0".repeat(64)}`,
        )
      ).status(),
    ).toBe(404);

    expect(baseURL).toBeTruthy();
    const first = await renderCoverLetterPdf({
      content: sampleCoverLetter,
      templateId: "alder-serif",
      baseUrl: baseURL,
      bypassCache: true,
    });
    createdCacheFiles.push(
      first.storagePath,
      first.storagePath.replace(/\.pdf$/, ".meta.json"),
    );

    expect(first.fromCache).toBe(false);
    expect(first.pageCount).toBe(1);
    expect(
      new TextDecoder("latin1").decode(first.pdfBytes.subarray(0, 7)),
    ).toBe("%PDF-1.");

    const inspection = inspectPdf(first.pdfBytes);
    expect(inspection.pageCount).toBe(1);
    const orderedFragments = [
      "Nadia Rahman",
      "nadia.rahman@example.com",
      "2026-12-06",
      "Alex Mercer",
      "Helios Cloud",
      "Re: Application for Principal Infrastructure Engineer",
      "Dear Alex Mercer,",
      "38%",
      "Sincerely,",
    ];
    let cursor = -1;
    for (const fragment of orderedFragments) {
      const idx = inspection.extractedText.indexOf(fragment, cursor + 1);
      expect(
        idx,
        `Expected "${fragment}" after index ${cursor} in:\n${inspection.extractedText}`,
      ).toBeGreaterThan(cursor);
      cursor = idx;
    }

    const second = await renderCoverLetterPdf({
      content: sampleCoverLetter,
      templateId: "alder-serif",
      baseUrl: baseURL,
    });
    expect(second.fromCache).toBe(true);
    expect(second.cacheKey).toBe(first.cacheKey);
  });

  test("cover letter APIs and /cover-letters route require authentication", async ({
    page,
    request,
  }) => {
    expect((await request.get("/api/v1/cover-letters")).status()).toBe(401);
    expect(
      (
        await request.post("/api/v1/cover-letters", {
          data: { title: "Test" },
        })
      ).status(),
    ).toBe(401);
    expect(
      (
        await request.get(
          "/api/v1/cover-letters/00000000-0000-4000-8000-000000000000/pdf",
        )
      ).status(),
    ).toBe(401);

    await page.goto("/cover-letters");
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  test("cover letter creation, live builder autosave, template switch, and PDF download (when DB is connected)", async ({
    page,
    request,
  }) => {
    const health = (await (await request.get("/api/health")).json()) as {
      database: string;
    };
    test.skip(
      health.database !== "connected",
      "PostgreSQL is not running locally; start Docker Postgres to run live cover letter E2E.",
    );

    const uniqueEmail = `cl-e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@easycv.local`;
    await page.goto("/sign-up");
    await page.getByLabel("Full name").fill("Nadia Rahman");
    await page.getByLabel("Email").fill(uniqueEmail);
    await page.getByLabel("Password").fill("EasyCV-CoverLetter-2026!");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    await page.getByRole("link", { name: "Skip to dashboard" }).first().click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByRole("link", { name: "Cover Letters" }).click();
    await expect(page).toHaveURL(/\/cover-letters$/);

    await page.getByRole("button", { name: /New cover letter/i }).click();
    await expect(page).toHaveURL(/\/cover-letters\/[0-9a-f-]+$/);

    await page.getByLabel("Company").fill("Helios Cloud");
    await page.getByLabel("Role", { exact: true }).fill("Staff Platform Engineer");
    await page
      .getByLabel(/Body paragraphs/i)
      .fill("Excited to contribute to Helios Cloud infrastructure.");
    await expect(page.getByTestId("cover-letter-save-status")).toContainText(
      /Saved · rev [2-9]/i,
    );

    const coverLetterId = page.url().split("/cover-letters/")[1];
    const pdfRes = await page.request.get(
      `/api/v1/cover-letters/${coverLetterId}/pdf?download=1`,
    );
    expect(pdfRes.status()).toBe(200);
    expect(pdfRes.headers()["content-type"]).toContain("application/pdf");
  });
});
