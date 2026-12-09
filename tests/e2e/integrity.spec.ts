import { expect, test, type APIRequestContext } from "@playwright/test";
import { createEmptyCvDocument, type CvDocument } from "../../src/lib/cv/schema";
import { createVersionFromMasterDocument } from "../../src/lib/cv/diff";
import { saveMasterCvDocument, insertCvVersion, insertCoverLetter, updateCvVersionRow, getCvVersionRow, getMasterCvSnapshot, deleteUserAccount } from "../../src/lib/mcp/queries";
import { createCoverLetterFromMaster } from "../../src/lib/cv/cover-letter";
import { getToolByName, type McpToolContext } from "../../src/lib/mcp/tools";

async function account(request: APIRequestContext) {
  const response = await request.post("/api/auth/sign-up/email", { data: { name: "Integrity Fixture", email: `integrity-${Date.now()}-${Math.random().toString(36).slice(2)}@easycv.local`, password: "Fixture-Password-2026!" } });
  expect(response.ok()).toBe(true);
  return (await response.json()).user.id as string;
}
function masterDocument(): CvDocument {
  return { ...createEmptyCvDocument(), basics: { fullName: "Integrity Fixture", email: "fixture@example.com", links: [] }, sections: [{ id: "experience", type: "experience", title: "Experience", entries: [{ id: "master-entry", company: "Fixture Company", role: "Engineer", startDate: "2022-01", isCurrent: true, bullets: ["Built dependable tools for customers."] }] }] };
}

test("atomic initial creation, concurrent edits, stale rename, policy parity and idempotent requests", async ({ request }) => {
  const userId = await account(request);
  try {
    const master = masterDocument();
    const initial = await Promise.allSettled([1, 2].map(() => saveMasterCvDocument({ userId, document: master, mode: "replace", expectedRevision: 0 })));
    expect(initial.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(initial.find((r) => r.status === "rejected")).toMatchObject({ reason: { status: 409 } });
    const document = createVersionFromMasterDocument(master);
    const input = { userId, document, title: "Original", templateId: "classic-clean", origin: "user" as const, policyVersion: null, validationWarnings: null, scoreSnapshot: null, targetJobTitle: null, targetCompany: null, clientRequestId: "fixture-idempotency" };
    const versions = await Promise.all([insertCvVersion(input), insertCvVersion(input)]);
    expect(versions[0].id).toBe(versions[1].id);
    const version = versions[0];
    const edits = await Promise.allSettled(["First", "Second"].map((title) => updateCvVersionRow(userId, version.id, { title }, 1)));
    expect(edits.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(edits.find((r) => r.status === "rejected")).toMatchObject({ reason: { status: 409 } });
    const stale = await request.put(`/api/v1/versions/${version.id}`, { data: { title: "Stale rename", expectedRevision: 1 } });
    expect(stale.status()).toBe(409);
    expect((await getCvVersionRow(userId, version.id))!.document).toEqual(document);
    const invalid = structuredClone(document);
    const entry = invalid.sections[0]!.entries[0]!;
    if ("company" in entry) entry.company = "Fabricated Company";
    const rest = await request.put(`/api/v1/versions/${version.id}`, { data: { document: invalid, expectedRevision: 2 } });
    expect(rest.status()).toBe(422);
    const context: McpToolContext = { userId, tokenId: null, tokenName: "fixture", scopes: [], appUrl: "http://localhost" };
    const mcp = await getToolByName("update_cv_version")!.handler(context, { versionId: version.id, document: invalid, expectedRevision: 2 });
    expect(mcp.isError).toBe(true); expect(mcp.structured?.status).toBe(422);
    const detached = structuredClone(document); delete detached.sections[0]!.entries[0]!.sourceEntryId;
    const preserved = await updateCvVersionRow(userId, version.id, { document: detached }, 2);
    expect((preserved.document as unknown as CvDocument).sections[0]!.entries[0]!.sourceEntryId).toBe("master-entry");
    const letter = { userId, title: "Letter", content: createCoverLetterFromMaster(master) as unknown as Record<string, unknown>, cvVersionId: null, origin: "user" as const, clientRequestId: "letter-idempotency" };
    const letters = await Promise.all([insertCoverLetter(letter), insertCoverLetter(letter)]);
    expect(letters[0].id).toBe(letters[1].id);
    const imported = await request.post("/api/v1/import", { data: { text: "Imported Fixture\nimport@example.com" } });
    expect(imported.status()).toBe(201);
    const { importJobId } = await imported.json();
    const revision = (await getMasterCvSnapshot(userId)).revision;
    await saveMasterCvDocument({ userId, document: { ...master, basics: { ...master.basics, fullName: "Newer edit" } }, mode: "replace", expectedRevision: revision });
    const confirmation = await request.post(`/api/v1/import/${importJobId}/confirm`, { data: { document: master, mode: "replace", expectedRevision: revision } });
    expect(confirmation.status()).toBe(409);
    expect((await getMasterCvSnapshot(userId)).document.basics.fullName).toBe("Newer edit");
  } finally { await deleteUserAccount(userId); }
});

test("guest storage denial preserves the draft and prevents navigation", async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error("Storage denied"); }; });
  await page.goto("/try");
  await page.getByLabel("Full name").fill("Unsaved guest fixture");
  await expect(page.getByTestId("editor-save-status")).toContainText(/error|failed/i);
  await expect(page.getByText("Browser storage is unavailable. Keep this page open to preserve your draft.")).toBeVisible();
  await expect(page.getByLabel("Full name")).toHaveValue("Unsaved guest fixture");
  await page.getByRole("link", { name: "Sign in", exact: true }).first().click();
  await expect(page).toHaveURL(/\/try$/);
});

test("failed editor saves stop automatic retries and keep workspace navigation in the draft", async ({ page }) => {
  const userId = await account(page.request);
  try {
    await saveMasterCvDocument({ userId, document: masterDocument(), mode: "replace", expectedRevision: 0 });
    await page.goto("/dashboard");
    await page.getByRole("navigation").getByRole("link", { name: "Master CV", exact: true }).click();
    await expect(page).toHaveURL(/\/master-cv$/);
    let attempts = 0;
    await page.route("**/api/v1/master-cv", async (route) => {
      if (route.request().method() !== "PUT") return route.continue();
      attempts++;
      return route.fulfill({ status: 422, json: { error: "validation_failed" } });
    });
    await page.getByLabel("Full name").fill("Unsaved member fixture");
    await expect(page.getByTestId("editor-save-status")).toContainText(/error/i);
    await page.waitForTimeout(1500);
    expect(attempts).toBe(1);
    await page.getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(page).toHaveURL(/\/master-cv$/);
    await expect(page.getByLabel("Full name")).toHaveValue("Unsaved member fixture");
    await page.evaluate(() => history.back());
    await expect(page).toHaveURL(/\/master-cv$/);
    await expect(page.getByLabel("Full name")).toHaveValue("Unsaved member fixture");
  } finally { await deleteUserAccount(userId); }
});

test("cover letter save failures preserve the draft and stop navigation", async ({ page }) => {
  const userId = await account(page.request);
  try {
    const created = await page.request.post("/api/v1/cover-letters", { data: { title: "Letter fixture" } });
    const { coverLetter } = await created.json();
    await page.goto(`/cover-letters/${coverLetter.id}`);
    let attempts = 0;
    await page.route(`**/api/v1/cover-letters/${coverLetter.id}`, async (route) => {
      if (route.request().method() !== "PUT") return route.continue();
      attempts++;
      return route.fulfill({ status: 409, json: { error: "revision_conflict", currentRevision: 2 } });
    });
    await page.getByLabel("Cover letter title").fill("Unsaved letter fixture");
    await expect(page.getByTestId("cover-letter-save-status")).toContainText(/conflict/i);
    await page.waitForTimeout(1500); expect(attempts).toBe(1);
    await page.getByRole("link", { name: "Cover Letters", exact: true }).first().click();
    await expect(page).toHaveURL(new RegExp(`/cover-letters/${coverLetter.id}$`));
    await expect(page.getByLabel("Cover letter title")).toHaveValue("Unsaved letter fixture");
  } finally { await deleteUserAccount(userId); }
});

test("dashboard rename sends only title and revision and refuses a stale card", async ({ page }) => {
  const userId = await account(page.request);
  try {
    await saveMasterCvDocument({ userId, document: masterDocument(), mode: "replace", expectedRevision: 0 });
    const create = await page.request.post("/api/v1/versions", { data: { title: "Rename fixture", fromMaster: true } });
    const { version } = await create.json();
    await page.goto("/dashboard");
    await updateCvVersionRow(userId, version.id, { title: "Newer title" }, 1);
    await page.getByRole("button", { name: "Actions for Rename fixture", exact: true }).click();
    await page.getByRole("menuitem", { name: "Edit title", exact: true }).click();
    await page.getByRole("dialog").getByLabel("Title", { exact: true }).fill("Stale card title");
    const sent = page.waitForRequest((request) => request.method() === "PUT" && request.url().endsWith(`/api/v1/versions/${version.id}`));
    await page.getByRole("button", { name: "Save title", exact: true }).click();
    expect((await sent).postDataJSON()).toEqual({ title: "Stale card title", expectedRevision: 1 });
    await expect(page.getByText("This resume changed. Refresh and try renaming again.")).toBeVisible();
    expect((await getCvVersionRow(userId, version.id))!.title).toBe("Newer title");
  } finally { await deleteUserAccount(userId); }
});
