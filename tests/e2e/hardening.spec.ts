import { expect, test } from "@playwright/test";

test.describe("Milestone 9 hardening: security headers, auth recovery, and account portability", () => {
  test("serves strict CSP and security headers on pages and API routes", async ({
    request,
  }) => {
    const homeRes = await request.get("/");
    expect(homeRes.status()).toBe(200);

    const csp = homeRes.headers()["content-security-policy"] ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("font-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    const scriptPolicy = csp.split(";").find((part) => part.trim().startsWith("script-src"))!;
    expect(scriptPolicy).toMatch(/'nonce-[^']+'/);
    expect(scriptPolicy).not.toContain("unsafe-inline");
    const nonce = /'nonce-([^']+)'/.exec(scriptPolicy)![1];
    expect(await homeRes.text()).toContain(`nonce="${nonce}"`);
    const next = await request.get("/");
    expect(next.headers()["content-security-policy"]).not.toContain(`'nonce-${nonce}'`);

    expect(homeRes.headers()["x-content-type-options"]).toBe("nosniff");
    expect(homeRes.headers()["x-frame-options"]).toBe("DENY");
    expect(homeRes.headers()["referrer-policy"]).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(homeRes.headers()["x-powered-by"]).toBeUndefined();

    const healthRes = await request.get("/api/health");
    expect(healthRes.headers()["content-security-policy"]).toContain(
      "default-src 'self'",
    );
    expect(healthRes.headers()["x-content-type-options"]).toBe("nosniff");
  });

  test("browser writes reject cross-origin requests and request caps run before parsing", async ({ request }) => {
    const crossOrigin = await request.put("/api/v1/master-cv", { headers: { Origin: "https://attacker.invalid" }, data: {} });
    expect(crossOrigin.status()).toBe(403);
    const json = await request.post("/api/v1/import", { headers: { "Content-Type": "application/json" }, data: "x".repeat(5 * 1024 * 1024 + 1) });
    expect(json.status()).toBe(413);
    const multipart = await request.post("/api/v1/import", { multipart: { file: { name: "fixture.txt", mimeType: "text/plain", buffer: Buffer.alloc(6 * 1024 * 1024 + 1) } } });
    expect(multipart.status()).toBe(413);
    expect((await request.get("/api/live")).status()).toBe(200);
    expect((await request.get("/api/ready")).status()).toBe(200);
  });

  test("renders password reset and email verification pages cleanly", async ({
    page,
  }) => {
    await page.goto("/forgot-password");
    await expect(
      page.getByRole("heading", { name: /Reset your password/i }),
    ).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();

    await page.goto("/reset-password");
    await expect(
      page.getByRole("heading", { name: /Choose a new password/i }),
    ).toBeVisible();

    await page.goto("/verify-email");
    await expect(
      page.getByRole("heading", { name: /Email verification/i }),
    ).toBeVisible();

    await page.goto("/sign-in");
    await expect(
      page.getByRole("link", { name: /Forgot password/i }),
    ).toHaveAttribute("href", "/forgot-password");
  });

  test("account export, deletion, and /settings/account require authentication", async ({
    page,
    request,
  }) => {
    expect((await request.get("/api/v1/account/export")).status()).toBe(401);
    expect(
      (
        await request.delete("/api/v1/account", {
          data: { confirmation: "DELETE MY ACCOUNT" },
        })
      ).status(),
    ).toBe(401);

    await page.goto("/settings/account");
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  test("exports account JSON without secret hashes and permanently deletes account (when DB is connected)", async ({
    page,
    request,
  }) => {
    const health = (await (await request.get("/api/health")).json()) as {
      database: string;
    };
    test.skip(
      health.database !== "connected",
      "PostgreSQL is not running locally; start Docker Postgres to run live account export/delete E2E.",
    );

    const uniqueEmail = `hardening-e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@easycv.local`;
    await page.goto("/sign-up");
    await page.getByLabel("Full name").fill("Morgan Riley");
    await page.getByLabel("Email").fill(uniqueEmail);
    await page.getByLabel("Password").fill("EasyCV-Hardening-2026!");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    await page.getByRole("link", { name: "Skip to dashboard" }).first().click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByRole("link", { name: "Account" }).click();
    await expect(page).toHaveURL(/\/settings\/account$/);
    await expect(page.getByText(uniqueEmail).first()).toBeVisible();

    // Verify account JSON export returns valid bundle with zero secret hashes
    const exportRes = await page.request.get("/api/v1/account/export");
    expect(exportRes.status()).toBe(200);
    expect(exportRes.headers()["content-disposition"]).toContain(
      "easycv-account-export-",
    );
    const rawExport = await exportRes.text();
    expect(rawExport).not.toContain("tokenHash");
    expect(rawExport).not.toContain("password");
    const parsedExport = JSON.parse(rawExport) as {
      exportVersion: number;
      account: { email: string; name: string };
    };
    expect(parsedExport.exportVersion).toBe(1);
    expect(parsedExport.account.email).toBe(uniqueEmail);
    expect(parsedExport.account.name).toBe("Morgan Riley");

    // Permanently delete account with exact confirmation phrase
    await page.getByLabel(/Type DELETE MY ACCOUNT/i).fill("DELETE MY ACCOUNT");
    await page
      .getByRole("button", { name: /Permanently delete account/i })
      .click();
    await expect(page).toHaveURL(/\/$/);

    // Subsequent authenticated API calls must fail
    const afterDeleteRes = await page.request.get("/api/v1/account/export");
    expect(afterDeleteRes.status()).toBe(401);
  });
});
