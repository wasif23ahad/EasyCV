import { expect, test } from "@playwright/test";
import { APPLICATION_MARKETS } from "../../src/lib/cv/markets";
import { SAMPLE_PROFILES } from "../../src/lib/cv/sample-profiles";

test("country filters show regional guidance and preserve paper size when opening the guest editor", async ({ page }) => {
  await page.goto("/templates");
  for (const market of APPLICATION_MARKETS) {
    await page.locator(`[data-market="${market.id}"]`).click();
    const guidance = page.getByTestId("market-guidance");
    await expect(guidance).toContainText(market.name);
    await expect(guidance).toContainText(market.pageSize === "Letter" ? "US Letter" : "A4");
    await expect(page.getByTestId("template-gallery-card")).toHaveCount(market.templateIds.length);
    await expect(page.locator(`[data-template-id="${market.templateIds[0]}"]`)).toBeVisible();
  }
  await page.locator('[data-market="ca"]').click();
  await page.locator('[data-template-id="classic-clean"]').getByRole("button", { name: "Use template", exact: true }).click();
  await expect(page).toHaveURL(/\/try\?template=classic-clean&market=ca$/);
  await expect(page.getByText(/Letter · .*Classic Clean/).first()).toBeVisible();
  await page.getByRole("button", { name: "Design", exact: true }).click();
  await page.getByLabel("Page format").click();
  await page.getByRole("option", { name: /^A4 \(/ }).click();
  await expect(page).toHaveURL(/\/try$/);
  await expect(page.getByTestId("editor-save-status")).toContainText("Saved locally");
  await page.reload();
  await expect(page.getByText(/A4 · .*Classic Clean/).first()).toBeVisible();
});

test("every fictional sample fits one complete page and fills both columns", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/templates");
  for (const profile of SAMPLE_PROFILES) {
    await page.locator(`[data-sample-persona="${profile.id}"]`).click();
    await expect(page.getByTestId("template-gallery-card").first()).toContainText(profile.document.basics.fullName);
    await expect(page.locator('[data-testid="public-template-grid"] [data-sample-ready="true"]')).toHaveCount(24);
    const failures = await page.getByTestId("template-gallery-card").evaluateAll(cards => cards.flatMap(card => {
      const frame = card.querySelector<HTMLElement>('[data-sample-page="true"]')!;
      const sheet = frame.querySelector<HTMLElement>(".cv-document-root")!;
      const frameRect = frame.getBoundingClientRect();
      const sheetRect = sheet.getBoundingClientRect();
      const blocks = Array.from(sheet.querySelectorAll<HTMLElement>(".cv-entry-block"));
      const errors: string[] = [];
      const id = card.getAttribute("data-template-id");
      if (sheetRect.height > frameRect.height + 1) errors.push(`${id}: sheet cropped by ${(sheetRect.height - frameRect.height).toFixed(1)}px`);
      if (blocks.some(block => block.getBoundingClientRect().bottom > frameRect.bottom + 1)) errors.push(`${id}: entry below page`);
      const columns = sheet.querySelectorAll<HTMLElement>(".cv-col-main, .cv-col-secondary");
      for (const column of columns) {
        const entries = Array.from(column.querySelectorAll<HTMLElement>(".cv-entry-block"));
        const bottom = Math.max(...entries.map(entry => entry.getBoundingClientRect().bottom));
        const fill = (bottom - frameRect.top) / frameRect.height;
        if (fill < 0.84 || fill > 0.98) errors.push(`${id}: ${column.tagName} fill ${(fill * 100).toFixed(0)}%`);
      }
      return errors;
    }));
    expect(failures, profile.id).toEqual([]);
  }
});

test("destination gallery is usable on mobile with no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["/", "/templates?market=bd", "/templates?market=us"]) {
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), route).toBeLessThanOrEqual(1);
  }
  await page.getByLabel("Search templates").fill("nonexistent-template");
  await expect(page.getByText("No templates match", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(page.getByTestId("template-gallery-card")).toHaveCount(24);
});
