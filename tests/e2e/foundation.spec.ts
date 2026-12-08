import { expect, test } from "@playwright/test";

test.describe("Milestone 1 foundation", () => {
  test("landing page renders editorial hero, SEO metadata, FAQ, and links to authentication", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Your next chapter/i }),
    ).toBeVisible();
    await expect(page.getByTestId("landing-hero-preview")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Common questions from job seekers/i }),
    ).toBeVisible();
    await expect(
      page.locator('script[type="application/ld+json"]'),
    ).toHaveCount(1);
    await expect(
      page.locator('meta[name="description"]'),
    ).toHaveAttribute("content", /ATS-friendly resume/i);
    await expect(
      page.getByRole("link", { name: "Sign in" }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Create account" }).first(),
    ).toBeVisible();
  });

  test("health endpoint responds with ok status", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.ok()).toBe(true);
    const body = (await response.json()) as {
      status: string;
      app: string;
      database: string;
    };
    expect(body.status).toBe("ok");
    expect(body.app).toBe("easycv");
    expect(["connected", "unavailable"]).toContain(body.database);
  });

  test("unauthenticated dashboard visit redirects to sign-in", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(
      page.getByRole("heading", { name: /Sign in to EasyCV/i }),
    ).toBeVisible();
  });

  test("sign-up and sign-in pages render required email/password inputs", async ({
    page,
  }) => {
    await page.goto("/sign-up");
    await expect(page.getByLabel("Full name")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Create account" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
  });

  test("email/password sign-up, dashboard access, sign-out, and sign-in flow (when DB is connected)", async ({
    page,
    request,
  }) => {
    const health = (await (await request.get("/api/health")).json()) as {
      database: string;
    };
    test.skip(
      health.database !== "connected",
      "PostgreSQL is not running locally; start Docker Postgres to run live auth E2E.",
    );

    const uniqueEmail = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@easycv.local`;
    const password = "EasyCV-Test-Password-2026!";

    await page.goto("/sign-up");
    await page.getByLabel("Full name").fill("E2E Test User");
    await page.getByLabel("Email").fill(uniqueEmail);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page).toHaveURL(/\/onboarding$/);
    await page.getByRole("link", { name: "Skip to dashboard" }).first().click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(
      page.getByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();
    await expect(page.getByText(uniqueEmail)).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/sign-in$/);

    await page.getByLabel("Email").fill(uniqueEmail);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText(uniqueEmail)).toBeVisible();
  });
});
