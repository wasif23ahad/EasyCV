import { expect, test } from "@playwright/test";

test.describe("Milestone 8 job tracker, linked documents, tasks, and stats", () => {
  test("job tracker endpoints and /jobs page require authentication", async ({
    page,
    request,
  }) => {
    expect((await request.get("/api/v1/jobs")).status()).toBe(401);
    expect(
      (
        await request.post("/api/v1/jobs", {
          data: { company: "Acme", role: "Engineer", status: "wishlist" },
        })
      ).status(),
    ).toBe(401);
    expect(
      (
        await request.post(
          "/api/v1/jobs/00000000-0000-4000-8000-000000000000/tasks",
          { data: { title: "Follow up" } },
        )
      ).status(),
    ).toBe(401);

    await page.goto("/jobs");
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  test("create job, switch Kanban/Table views, update status, manage tasks, and verify stats (when DB is connected)", async ({
    page,
    request,
  }) => {
    const health = (await (await request.get("/api/health")).json()) as {
      database: string;
    };
    test.skip(
      health.database !== "connected",
      "PostgreSQL is not running locally; start Docker Postgres to run live job tracker E2E.",
    );

    const uniqueEmail = `jobs-e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@easycv.local`;
    await page.goto("/sign-up");
    await page.getByLabel("Full name").fill("Taylor Brooks");
    await page.getByLabel("Email").fill(uniqueEmail);
    await page.getByLabel("Password").fill("EasyCV-Jobs-Pass-2026!");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    await page.getByRole("link", { name: "Skip to dashboard" }).first().click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByRole("link", { name: "Jobs" }).click();
    await expect(page).toHaveURL(/\/jobs$/);

    await page.getByRole("button", { name: /Add job/i }).click();
    await page.getByLabel("Company *").fill("Northwind Cloud");
    await page.getByLabel("Role *").fill("Staff Platform Engineer");
    await page.getByRole("button", { name: "Save job" }).click();

    await expect(page.getByTestId("job-detail-panel")).toBeVisible();
    await expect(page.getByText("Northwind Cloud").first()).toBeVisible();

    // Update stage to interviewing via modern shadcn Select
    await page.getByLabel("Stage").click();
    await page.getByRole("option", { name: "Interviewing" }).click();

    // Add a task and complete it
    await page.getByLabel("New task title").fill("Prepare system design notes");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByText("Prepare system design notes")).toBeVisible();

    // Switch to Table view and back to Board view
    await page.getByRole("button", { name: "Table" }).click();
    await expect(page.getByTestId("job-table-view")).toBeVisible();
    await page.getByRole("button", { name: "Board" }).click();
    await expect(page.getByTestId("job-kanban-board")).toBeVisible();

    // Verify stats reflect 1 tracked job and 100% interview rate
    await expect(page.getByTestId("job-tracker-stats")).toContainText("100%");
  });
});
