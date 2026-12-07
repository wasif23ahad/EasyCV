import { expect, test } from "@playwright/test";

test.describe("Public Pre-Sign-In Template Gallery & Guided Profile Onboarding", () => {
  test("visitors can preview all 18 live populated templates, switch personas, inspect full preview, and launch /try before signing in", async ({
    page,
  }) => {
    await page.goto("/templates");
    await expect(page).toHaveURL(/\/templates$/);

    const cards = page.getByTestId("template-gallery-card");
    await expect(cards).toHaveCount(18);
    // Live populated sample CV text renders directly inside the gallery cards
    await expect(cards.first()).toContainText("Nadia Rahman");

    // Switch live sample CV persona to Academic CV
    await page.locator('[data-sample-persona="research-academia"]').click();
    await expect(cards.first()).toContainText("Dr. Henrik Lindholm");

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

  test("guided profile onboarding recommends templates deterministically, keeps all 18 non-binding, and seeds regional defaults into /try", async ({
    page,
  }) => {
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/onboarding$/);

    // Step 1: Academic / Research CV
    await page.locator('[data-onboarding-track="academic"]').click();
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
      page.getByTestId("onboarding-other-templates").locator("[data-other-template]"),
    ).toHaveCount(15);

    // Pick Academic Classic and verify /try opens with Letter + Academic Classic + Publications section
    await suggested
      .locator('[data-suggested-template="classic-academic"]')
      .getByRole("button", { name: /Start with Academic Classic/i })
      .click();

    await expect(page).toHaveURL(/\/try\?from=onboarding$/);
    await expect(page.getByText(/Letter · .*Academic Classic/i)).toBeVisible();
    await expect(page.getByTestId("section-nav-list")).toContainText(
      "Publications",
    );
  });
});
