import { expect, test } from "@playwright/test";

test.describe("Milestone 5 Master CV, three-pane editor, and guest draft", () => {
  test("guest three-pane editor supports live editing, undo/redo, section reordering, design panel, localStorage persistence, and sign-up handoff", async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .getByRole("link", { name: /Build my CV/i })
      .click();
    await expect(page).toHaveURL(/\/try\?template=dhaka-professional$/);

    // Three panes are visible: Section nav, Basics form, Live Preview
    await expect(page.getByTestId("section-nav-list")).toBeVisible();
    const fullNameInput = page.getByLabel("Full name");
    await expect(fullNameInput).toHaveValue("Alex Rivera");
    await expect(
      page.locator("[data-cv-preview-page]").first(),
    ).toContainText("Alex Rivera");

    // Live edit + Undo / Redo
    await fullNameInput.fill("Elena Rostova");
    await expect(
      page.locator("[data-cv-preview-page]").first(),
    ).toContainText("Elena Rostova");

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(fullNameInput).toHaveValue("Alex Rivera");
    await expect(
      page.locator("[data-cv-preview-page]").first(),
    ).toContainText("Alex Rivera");

    await page.getByRole("button", { name: "Redo" }).click();
    await expect(fullNameInput).toHaveValue("Elena Rostova");

    // Reorder sections via section navigator
    const initialOrder = await page
      .locator("[data-nav-section-id]")
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-nav-section-id")));
    expect(initialOrder[0]).toBe("sec-summary");
    expect(initialOrder[1]).toBe("sec-experience");

    await page.getByRole("button", { name: "Move Summary down" }).click();
    const reordered = await page
      .locator("[data-nav-section-id]")
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-nav-section-id")));
    expect(reordered[0]).toBe("sec-experience");
    expect(reordered[1]).toBe("sec-summary");

    // Add a new section via modern shadcn Select
    await page.getByLabel("Section type to add").click();
    await page.getByRole("option", { name: "Projects", exact: true }).click();
    await page.getByRole("button", { name: "Add section" }).click();
    await expect(page.getByLabel("Section heading")).toHaveValue("Projects");

    // Design panel: anchored customize rail, template switch, entry layout, and page size
    await page.getByRole("button", { name: "Design" }).click();
    await expect(page.getByTestId("customize-anchor-rail")).toBeVisible();
    await page.getByRole("button", { name: "Show all 24 templates" }).click();
    await page.locator('[data-template-option="harbor-rail"]').click();
    await page.getByLabel("Page format").click();
    await page.getByRole("option", { name: /US Letter/i }).click();
    await page.getByRole("radio", { name: "Right Dates" }).click();
    await expect(page.getByText(/Letter · .*Harbor Rail/i)).toBeVisible();

    // Wait briefly for debounced guest localStorage save, then reload and verify persistence
    await expect(page.getByTestId("editor-save-status")).toContainText(
      /Saved locally/i,
    );
    await page.reload();
    await expect(page.getByLabel("Full name")).toHaveValue("Elena Rostova");
    await expect(page.getByText(/Letter · .*Harbor Rail/i)).toBeVisible();

    // Guest Save & Export prompt links to /sign-up?from=guest with migration notice
    await page.getByRole("button", { name: /Save & Export PDF/i }).click();
    await expect(page.getByTestId("guest-signup-prompt")).toBeVisible();
    await page
      .getByRole("link", { name: /Create account & keep draft/i })
      .click();
    await expect(page).toHaveURL(/\/sign-up\?from=guest$/);
    await expect(
      page.getByTestId("guest-draft-migration-notice"),
    ).toBeVisible();
  });

  test("dynamic per-entry hide/show, focused entry editor, multiple Skills sections via Add Content modal, and manual page break", async ({
    page,
  }) => {
    await page.goto("/try");

    // Expand Experience card and toggle first role hidden -> disappears from live preview
    await page.getByRole("button", { name: /Expand Experience/i }).click();
    await expect(
      page.locator("[data-cv-preview-page]").first(),
    ).toContainText("Northwind Systems");

    await page
      .getByRole("button", { name: /Hide Senior Software Engineer from CV/i })
      .click();
    await expect(
      page.locator("[data-cv-preview-page]").first(),
    ).not.toContainText("Northwind Systems");

    // Re-include the role -> reappears in live preview
    await page
      .getByRole("button", { name: /Include Senior Software Engineer in CV/i })
      .click();
    await expect(
      page.locator("[data-cv-preview-page]").first(),
    ).toContainText("Northwind Systems");

    // Click entry row -> opens focused in-place Edit Entry view -> test 4-way text alignment -> Done returns cleanly
    await page
      .locator('[data-editor-entry-id="exp-1"] button')
      .first()
      .click();
    await expect(page.getByTestId("focused-entry-editor")).toBeVisible();
    await page
      .getByTestId("focused-entry-editor")
      .getByRole("button", { name: "Justify text" })
      .first()
      .click();
    await expect(
      page.locator('[data-cv-entry-id="exp-1"] [data-cv-text-align="justify"]').first(),
    ).toBeVisible();
    await page
      .getByTestId("focused-entry-editor")
      .getByRole("button", { name: "Align center" })
      .first()
      .click();
    await expect(
      page.locator('[data-cv-entry-id="exp-1"] [data-cv-text-align="center"]').first(),
    ).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.getByTestId("focused-entry-editor")).toHaveCount(0);

    // Click Live ATS Readiness pill in Live Preview bar -> displays pure-TS score breakdown
    await page.getByTestId("live-ats-readiness-trigger").click();
    const atsPopover = page.getByTestId("live-ats-readiness-popover");
    await expect(atsPopover).toBeVisible();
    await expect(atsPopover).toContainText("Live ATS Readiness");
    await page.keyboard.press("Escape");

    // Open + Add Content modal and add a second Skills section
    await page.getByRole("button", { name: "Add Content" }).click();
    await page.getByRole("button", { name: /Skills/i }).click();
    await expect(page.getByLabel("Section heading")).toHaveValue("Skills 2");

    // Toggle Page break before Skills 2 -> forces a second page frame in Live Preview
    await page.getByRole("button", { name: /Page break/i }).click();
    await expect(page.locator("[data-cv-preview-page]")).toHaveCount(2);

    // Open Browse templates modal inside Design showing all 18 templates
    await page.getByRole("button", { name: "Design" }).click();
    await page.getByRole("button", { name: "Browse templates" }).click();
    await expect(
      page.getByRole("heading", { name: /Browse Design Templates \(24\)/i }),
    ).toBeVisible();
  });

  test("v1 Master CV and version REST endpoints and /master-cv page require authentication", async ({
    page,
    request,
  }) => {
    expect((await request.get("/api/v1/master-cv")).status()).toBe(401);
    expect((await request.delete("/api/v1/master-cv")).status()).toBe(401);
    expect((await request.get("/api/v1/master-cv/pdf")).status()).toBe(401);
    expect((await request.get("/api/v1/versions")).status()).toBe(401);
    expect(
      (
        await request.post("/api/v1/versions", {
          data: { fromMaster: true },
        })
      ).status(),
    ).toBe(401);

    await page.goto("/master-cv");
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  test("guest draft sign-up migration, autosave revision check, new version from Master CV, diff view, and PDF download (when DB is connected)", async ({
    page,
    request,
  }) => {
    const health = (await (await request.get("/api/health")).json()) as {
      database: string;
    };
    test.skip(
      health.database !== "connected",
      "PostgreSQL is not running locally; start Docker Postgres to run live editor DB E2E.",
    );

    // 1. Edit a guest draft on /try
    await page.goto("/try");
    await page.getByLabel("Full name").fill("Priya Nair");
    await expect(page.getByTestId("editor-save-status")).toContainText(
      /Saved locally/i,
    );

    // 2. Sign up from guest draft -> automatically migrates to /master-cv
    await page.goto("/sign-up?from=guest");
    const uniqueEmail = `editor-e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@easycv.local`;
    await page.getByLabel("Full name").fill("Priya Nair");
    await page.getByLabel("Email").fill(uniqueEmail);
    await page.getByLabel("Password").fill("EasyCV-Editor-Pass-2026!");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page).toHaveURL(/\/master-cv$/);
    await expect(page.getByLabel("Full name")).toHaveValue("Priya Nair");

    // 3. Edit Master CV headline + switch template & page size -> persists on Dashboard, reload, PDF, and forked versions
    await page.getByLabel("Headline / Title").fill("Principal Engineer");
    await page.getByRole("button", { name: "Design" }).click();
    await page.getByRole("button", { name: "Show all 24 templates" }).click();
    await page.locator('[data-template-option="harbor-rail"]').click();
    await page.getByLabel("Page format").click();
    await page.getByRole("option", { name: /US Letter/i }).click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("editor-save-status")).toContainText(
      /Saved · rev [2-9]/i,
    );

    // Navigate to Dashboard -> Master CV card must keep Harbor Rail (NOT reset to Academic Classic)
    await page.getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    const masterCard = page.getByTestId("dashboard-master-cv-card");
    await expect(masterCard).toContainText("Harbor Rail");
    await expect(
      masterCard.locator('[data-cv-template="harbor-rail"]'),
    ).toBeVisible();

    // Return to /master-cv -> Harbor Rail + Letter are preserved across reload
    await page.goto("/master-cv");
    await expect(page.getByText(/Letter · .*Harbor Rail/i)).toBeVisible();

    // Master CV PDF endpoint renders saved template & overrides cleanly
    const masterPdfRes = await page.request.get(
      "/api/v1/master-cv/pdf?download=1",
    );
    expect(masterPdfRes.status()).toBe(200);
    expect(masterPdfRes.headers()["content-type"]).toContain("application/pdf");

    // 4. Verify optimistic revision conflict check returns 409 for stale expectedRevision
    const conflictRes = await page.request.put("/api/v1/master-cv", {
      data: {
        expectedRevision: 0,
        document: {
          schemaVersion: 1,
          basics: { fullName: "Stale", email: "", links: [] },
          sections: [],
        },
      },
    });
    expect(conflictRes.status()).toBe(409);

    // 5. Create "New version from Master CV" from dashboard -> inherits Harbor Rail -> edit -> check Diff vs Master
    await page.goto("/dashboard");
    await page
      .getByRole("button", { name: /New version from Master CV/i })
      .click();
    await expect(page).toHaveURL(/\/versions\/[0-9a-f-]+$/);
    await expect(page.getByText(/Letter · .*Harbor Rail/i)).toBeVisible();

    await page
      .getByLabel("Headline / Title")
      .fill("Principal Platform Engineer");
    await page.getByRole("button", { name: /Diff vs Master/i }).click();
    await expect(page.getByText(/Diff Against Master CV/i)).toBeVisible();
    await expect(
      page.getByText("Principal Platform Engineer").first(),
    ).toBeVisible();

    // 6. Verify PDF download endpoint returns a valid PDF document
    const versionId = page.url().split("/versions/")[1];
    const pdfRes = await page.request.get(
      `/api/versions/${versionId}/pdf?download=1`,
    );
    expect(pdfRes.status()).toBe(200);
    expect(pdfRes.headers()["content-type"]).toContain("application/pdf");
    const pdfBuf = await pdfRes.body();
    expect(pdfBuf.subarray(0, 7).toString("latin1")).toBe("%PDF-1.");

    // 7. Delete Master CV via direct trash icon on Dashboard -> resets to fresh empty state while tailored version stays intact
    await page.goto("/dashboard");
    await page
      .getByTestId("dashboard-master-cv-card")
      .getByRole("button", { name: "Delete Master CV" })
      .click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Delete Master CV" })
      .click();
    await expect(page.getByTestId("dashboard-master-cv-card")).toContainText(
      "Set up your Master CV",
    );
    await expect(page.getByText("Not created yet").first()).toBeVisible();
  });
});
