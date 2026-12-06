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
  });
});
