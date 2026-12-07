import { expect, test } from "@playwright/test";

test.describe("Public Pre-Sign-In Template Gallery & Post-Signup Guided Profile Onboarding", () => {
  test("visitors can preview all 18 live populated templates before sign-in, without Guided Setup in menu bars", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("link", { name: /Guided Setup/i }),
    ).toHaveCount(0);

    await page.goto("/templates");
    await expect(page).toHaveURL(/\/templates$/);
    await expect(
      page.getByRole("link", { name: /Guided Setup/i }),
    ).toHaveCount(0);

    const cards = page.getByTestId("template-gallery-card");
    await expect(cards).toHaveCount(18);
    // Live populated sample CV text renders directly inside the gallery cards
    await expect(cards.first()).toContainText("Nadia Rahman");

    // Switch live sample CV persona to Academic CV
    await page.locator('[data-sample-persona="research-academia"]').click();
    await expect(cards.first()).toContainText("Dr. Henrik Lindholm");

    // Side-by-Side Template Compare: pick 2 templates and inspect both live
    await page.locator('[data-compare-toggle="classic-clean"]').click();
    await page.locator('[data-compare-toggle="keystone-grid"]').click();
    const compareBar = page.getByTestId("template-compare-bar");
    await expect(compareBar).toBeVisible();
    await compareBar
      .getByRole("button", { name: "Compare side-by-side" })
      .click();
    const compareModal = page.getByTestId("template-compare-modal");
    await expect(compareModal).toBeVisible();
    await expect(
      compareModal.locator('[data-compare-column="classic-clean"]'),
    ).toContainText("Dr. Henrik Lindholm");
    await expect(
      compareModal.locator('[data-compare-column="keystone-grid"]'),
    ).toContainText("Dr. Henrik Lindholm");
    await page.keyboard.press("Escape");
    await expect(compareModal).toBeHidden();

    // Open Full Preview modal on Oxford Banner and launch editor directly
    const oxfordCard = page.locator('[data-template-id="oxford-banner"]');
    await oxfordCard.getByRole("button", { name: "Preview", exact: true }).click();
    const modal = page.getByTestId("template-preview-modal");
    await expect(modal).toBeVisible();
    await expect(modal).toContainText("Oxford Banner");
    await expect(modal).toContainText("Dr. Henrik Lindholm");

    await modal.getByRole("button", { name: /Use Oxford Banner/i }).click();
    await expect(page).toHaveURL(/\/try\?template=oxford-banner$/);
    await expect(page.getByText(/Oxford Banner/i).first()).toBeVisible();
  });

  test("/onboarding requires authentication and appears automatically after creating an account", async ({
    page,
    request,
  }) => {
    // Unauthenticated visitors are redirected away from /onboarding
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/sign-in$/);

    const health = (await (await request.get("/api/health")).json()) as {
      database: string;
    };
    test.skip(
      health.database !== "connected",
      "PostgreSQL is not running locally; start Docker Postgres to run live post-signup onboarding E2E.",
    );

    const uniqueEmail = `onboarding-e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@easycv.local`;
    await page.goto("/sign-up");
    await page.getByLabel("Full name").fill("Dr. Clara Sato");
    await page.getByLabel("Email").fill(uniqueEmail);
    await page.getByLabel("Password").fill("EasyCV-Onboard-2026!");
    await page.getByRole("button", { name: "Create account" }).click();

    // Automatically lands on Guided Setup right after account creation
    await expect(page).toHaveURL(/\/onboarding$/);

    // Step 1: Academic / Research CV + live blueprint personalizes with user's name & updates instantly
    const blueprint = page.getByTestId("onboarding-live-blueprint");
    await expect(blueprint).toBeVisible();
    await expect(blueprint).toContainText("Dr. Clara Sato");
    await page.locator('[data-onboarding-track="academic"]').click();
    await expect(blueprint).toContainText("Academic Classic");
    await expect(blueprint).toContainText("Publications");
    await page
      .getByLabel(/Target role or headline/i)
      .fill("Computational Biology Fellow");
    await expect(blueprint).toContainText("Computational Biology Fellow");
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 2: United States & Canada (US Letter + No Photo)
    await page.locator('[data-onboarding-country="us-ca"]').click();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 3: Strict ATS single-column preference
    await page.locator('[data-onboarding-layout="ats-first"]').click();
    await page.getByRole("button", { name: /See suggested templates/i }).click();

    // Step 4: Verify regional summary + top 3 suggested templates + live sample CV
    await expect(page.getByTestId("onboarding-regional-summary")).toContainText(
      "US Letter",
    );
    await expect(page.getByTestId("onboarding-regional-summary")).toContainText(
      "Publications",
    );

    const suggested = page.getByTestId("onboarding-suggested-templates");
    await expect(
      suggested.locator('[data-suggested-template="classic-academic"]'),
    ).toBeVisible();
    await expect(suggested).toContainText("Best match");
    await expect(suggested).toContainText("Dr. Henrik Lindholm");

    // Non-binding freedom: expand all other 15 templates and confirm user can pick any
    await page.getByRole("button", { name: /Browse all 18 templates/i }).click();
    await expect(
      page
        .getByTestId("onboarding-other-templates")
        .locator("[data-other-template]"),
    ).toHaveCount(15);

    // Pick Academic Classic -> saves Master CV directly and opens /master-cv
    await suggested
      .locator('[data-suggested-template="classic-academic"]')
      .getByRole("button", { name: /Start with Academic Classic/i })
      .click();

    await expect(page).toHaveURL(/\/master-cv$/);
    await expect(page.getByLabel("Full name")).toHaveValue("Dr. Clara Sato");
    await expect(page.getByLabel("Headline / Title")).toHaveValue(
      "Computational Biology Fellow",
    );
    await expect(page.getByText(/Letter · .*Academic Classic/i)).toBeVisible();
    await expect(page.getByTestId("section-nav-list")).toContainText(
      "Publications",
    );
  });
});
