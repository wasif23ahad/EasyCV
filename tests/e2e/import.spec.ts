import { expect, test } from "@playwright/test";

const SAMPLE_PASTE_RESUME = `Nadia Chen
Senior Systems Engineer
nadia.chen@example.com | +1 415 555 0177 | San Francisco, CA

Experience
Senior Systems Engineer — Nimbus Cloud | Jan 2022 - Present
- Reduced query p95 latency by 41% across 8 PostgreSQL clusters.
- Led Kubernetes zero-downtime migration for 30 microservices.

Education
B.S. Computer Science — UC San Diego | 2015 - 2019

Skills
TypeScript, Go, PostgreSQL, Kubernetes, Docker`;

test.describe("Milestone 6 resume import and review screen", () => {
  test("import endpoints and /import page require authentication", async ({
    page,
    request,
  }) => {
    expect((await request.get("/api/v1/import")).status()).toBe(401);
    expect(
      (
        await request.post("/api/v1/import", {
          data: { text: SAMPLE_PASTE_RESUME },
        })
      ).status(),
    ).toBe(401);
    expect(
      (
        await request.post(
          "/api/v1/import/00000000-0000-4000-8000-000000000000/confirm",
          {
            data: {
              mode: "merge",
              document: {
                schemaVersion: 1,
                basics: { fullName: "Test", email: "", links: [] },
                sections: [],
              },
            },
          },
        )
      ).status(),
    ).toBe(401);

    await page.goto("/import");
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  test("paste resume -> review warnings & edit -> confirm into Master CV (when DB is connected)", async ({
    page,
    request,
  }) => {
    const health = (await (await request.get("/api/health")).json()) as {
      database: string;
    };
    test.skip(
      health.database !== "connected",
      "PostgreSQL is not running locally; start Docker Postgres to run live import E2E.",
    );

    const uniqueEmail = `import-e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@easycv.local`;
    await page.goto("/sign-up");
    await page.getByLabel("Full name").fill("Nadia Chen");
    await page.getByLabel("Email").fill(uniqueEmail);
    await page.getByLabel("Password").fill("EasyCV-Import-Pass-2026!");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    await page.getByRole("link", { name: "Skip to dashboard" }).first().click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByRole("link", { name: "Import", exact: true }).click();
    await expect(page).toHaveURL(/\/import$/);

    await page.getByRole("button", { name: /Paste Resume Text/i }).click();
    await page.getByLabel("Resume text").fill(SAMPLE_PASTE_RESUME);
    await page.getByRole("button", { name: /Parse & Review/i }).click();

    await expect(page.getByTestId("import-review-screen")).toBeVisible();
    await expect(page.getByLabel("Full name")).toHaveValue("Nadia Chen");
    await page
      .getByLabel("Headline / Title")
      .fill("Staff Distributed Systems Engineer");

    await page.getByRole("button", { name: /Save to Master CV/i }).click();
    await expect(page).toHaveURL(/\/master-cv$/);
    await expect(page.getByLabel("Full name")).toHaveValue("Nadia Chen");
    await expect(page.getByLabel("Headline / Title")).toHaveValue(
      "Staff Distributed Systems Engineer",
    );

    // Dashboard Master CV overview card reflects the saved resume details
    await page.getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    const masterCard = page.getByTestId("dashboard-master-cv-card");
    await expect(masterCard).toContainText("Nadia Chen");
    await expect(masterCard).toContainText("Staff Distributed Systems Engineer");
    await expect(masterCard).toContainText("3 sections · 3 entries");
    const saved = (await (await page.request.get("/api/v1/master-cv")).json()) as {
      document: { sections: Array<{ type: string; entries: unknown[] }> };
    };
    expect(saved.document.sections.map(section => ({ type: section.type, count: section.entries.length }))).toEqual(
      expect.arrayContaining([{ type: "experience", count: 1 }, { type: "education", count: 1 }, { type: "skills", count: 1 }]),
    );
  });

  test("upload real PDF resume -> parse without DOMMatrix error -> save -> inspect on dashboard (when DB is connected)", async ({
    browser,
    page,
    request,
  }) => {
    const health = (await (await request.get("/api/health")).json()) as {
      database: string;
    };
    test.skip(
      health.database !== "connected",
      "PostgreSQL is not running locally; start Docker Postgres to run live PDF upload E2E.",
    );

    // Render a real text-based PDF resume via headless Chromium
    const pdfPage = await browser.newPage();
    let pdfBytes: Buffer;
    try {
      await pdfPage.setContent(`
        <body style="font-family: sans-serif; padding: 32px; font-size: 11pt;">
          <h1 style="font-size: 24pt; margin: 0;">Tariq Hasan</h1>
          <p style="margin: 4px 0 16px;">Dhaka, Bangladesh | tariq.hasan@example.com | +880 1711 223344 | github.com/tariqhasan</p>
          <h2 style="font-size: 13pt;">Experience</h2>
          <p><strong>Backend Engineer — FinStack</strong> | Jan 2023 - Present</p>
          <ul>
            <li>Built high-throughput ledger pipelines processing 50k transactions/minute.</li>
          </ul>
          <h2 style="font-size: 13pt;">Technical Skills &amp; Tools</h2>
          <p>TypeScript, Go, PostgreSQL, Docker</p>
        </body>
      `);
      pdfBytes = await pdfPage.pdf({ format: "A4" });
    } finally {
      await pdfPage.close();
    }

    const uniqueEmail = `pdf-import-e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@easycv.local`;
    await page.goto("/sign-up");
    await page.getByLabel("Full name").fill("Tariq Hasan");
    await page.getByLabel("Email").fill(uniqueEmail);
    await page.getByLabel("Password").fill("EasyCV-Pdf-Pass-2026!");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    await page.getByRole("link", { name: "Skip to dashboard" }).first().click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByRole("link", { name: "Import", exact: true }).click();
    await expect(page).toHaveURL(/\/import$/);

    await page.locator("#resume-file-upload").setInputFiles({
      name: "TariqHasan_Resume.pdf",
      mimeType: "application/pdf",
      buffer: pdfBytes,
    });
    await page.getByRole("button", { name: /Parse & Review/i }).click();

    await expect(page.getByTestId("import-review-screen")).toBeVisible();
    await expect(page.getByTestId("import-failed-banner")).toHaveCount(0);
    await expect(page.getByLabel("Full name")).toHaveValue("Tariq Hasan");
    await expect(page.getByLabel("Email")).toHaveValue("tariq.hasan@example.com");

    await page.getByRole("button", { name: /Save to Master CV/i }).click();
    await expect(page).toHaveURL(/\/master-cv$/);

    await page.getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    const masterCard = page.getByTestId("dashboard-master-cv-card");
    await expect(masterCard).toContainText("Tariq Hasan");
    await expect(masterCard).toContainText("tariq.hasan@example.com");
    await expect(masterCard).toContainText("2 sections · 2 entries");
    const saved = (await (await page.request.get("/api/v1/master-cv")).json()) as {
      document: { sections: Array<{ type: string; entries: unknown[] }> };
    };
    expect(saved.document.sections.map(section => ({ type: section.type, count: section.entries.length }))).toEqual(
      expect.arrayContaining([{ type: "experience", count: 1 }, { type: "skills", count: 1 }]),
    );
  });
});
