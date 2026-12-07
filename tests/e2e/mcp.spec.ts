import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { expect, test } from "@playwright/test";
import type { CvDocument } from "../../src/lib/cv/schema";

const sampleMasterCv: CvDocument = {
  schemaVersion: 1,
  basics: {
    fullName: "Jordan Alvarez",
    headline: "Staff Full-Stack Engineer",
    email: "jordan.alvarez@example.com",
    phone: "+1 312 555 0144",
    location: "Chicago, IL",
    links: [{ label: "GitHub", url: "https://github.com/jordanalvarez" }],
  },
  sections: [
    {
      id: "sec-exp",
      type: "experience",
      title: "Experience",
      entries: [
        {
          id: "m-exp-1",
          company: "Lakefront Systems",
          role: "Staff Software Engineer",
          location: "Chicago, IL",
          startDate: "2022-03",
          isCurrent: true,
          bullets: [
            "Reduced API latency by 35% across 8 TypeScript and PostgreSQL services.",
            "Designed Docker and Kubernetes release automation for 50 engineers.",
          ],
        },
      ],
    },
    {
      id: "sec-edu",
      type: "education",
      title: "Education",
      entries: [
        {
          id: "m-edu-1",
          institution: "University of Illinois",
          degree: "B.S.",
          field: "Computer Science",
          startDate: "2014-09",
          endDate: "2018-05",
          bullets: [],
        },
      ],
    },
    {
      id: "sec-skills",
      type: "skills",
      title: "Skills",
      entries: [
        {
          id: "m-sk-1",
          category: "Core Stack",
          skills: ["TypeScript", "Next.js", "PostgreSQL", "Docker", "Kubernetes"],
        },
      ],
    },
  ],
};

async function connectMcpSdkClient(mcpUrl: string, token: string): Promise<{
  client: Client;
  close: () => Promise<void>;
}> {
  const transport = new StreamableHTTPClientTransport(new URL(mcpUrl), {
    requestInit: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });
  const client = new Client({ name: "easycv-e2e-client", version: "1.0.0" });
  await client.connect(transport);
  return {
    client,
    close: async () => {
      await client.close();
    },
  };
}

test.describe("Milestone 4 MCP server and UI", () => {
  test("POST /mcp rejects unauthenticated requests with 401 and GET/DELETE return 405", async ({
    request,
  }) => {
    const noTokenRes = await request.post("/mcp", {
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      data: { jsonrpc: "2.0", id: 1, method: "tools/list" },
    });
    expect(noTokenRes.status()).toBe(401);
    expect(noTokenRes.headers()["www-authenticate"]).toContain("Bearer");

    const getRes = await request.get("/mcp");
    expect(getRes.status()).toBe(405);
    expect(getRes.headers()["allow"]).toBe("POST");

    const deleteRes = await request.delete("/mcp");
    expect(deleteRes.status()).toBe(405);
  });

  test("unauthenticated visits to MCP settings and session APIs are protected", async ({
    page,
    request,
  }) => {
    const tokensRes = await request.get("/api/mcp-tokens");
    expect(tokensRes.status()).toBe(401);

    const auditRes = await request.get("/api/mcp-audit");
    expect(auditRes.status()).toBe(401);

    const pdfRes = await request.get("/api/pdf/nonexistent-key");
    expect(pdfRes.status()).toBe(401);

    await page.goto("/settings/mcp");
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  test("official MCP SDK client end-to-end tailor flow, scoping, audit log, rate limit, and version view (when DB is connected)", async ({
    page,
    request,
    baseURL,
  }) => {
    const health = (await (await request.get("/api/health")).json()) as {
      database: string;
    };
    test.skip(
      health.database !== "connected",
      "PostgreSQL is not running locally; start Docker Postgres to run live MCP SDK E2E.",
    );

    expect(baseURL).toBeTruthy();
    const mcpUrl = `${baseURL}/mcp`;

    // 1. Sign up a fresh account
    const uniqueEmail = `mcp-e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@easycv.local`;
    const password = "EasyCV-MCP-Password-2026!";

    await page.goto("/sign-up");
    await page.getByLabel("Full name").fill("Jordan Alvarez");
    await page.getByLabel("Email").fill(uniqueEmail);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    await page.getByRole("link", { name: "Skip to dashboard" }).first().click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // 2. Navigate to MCP settings UI and create a read-only token
    await page
      .getByRole("navigation")
      .getByRole("link", { name: "MCP & Tokens" })
      .click();
    await expect(page).toHaveURL(/\/settings\/mcp$/);
    await expect(
      page.getByRole("heading", { name: /MCP Server & Access Tokens/i }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Read-only" }).click();
    await page.getByLabel("Token name").fill("Read Only Client");
    await page.getByRole("button", { name: "Generate token" }).click();

    const banner = page.getByTestId("mcp-created-token-banner");
    await expect(banner).toBeVisible();
    const readOnlyToken = (await banner.locator("pre").innerText()).trim();
    expect(readOnlyToken.startsWith("ecv_")).toBe(true);

    // Connect official MCP SDK client with read-only token and verify scoped tools/list
    const readOnlyConn = await connectMcpSdkClient(mcpUrl, readOnlyToken);
    try {
      const { tools } = await readOnlyConn.client.listTools();
      const toolNames = tools.map((t) => t.name);
      expect(toolNames).toContain("get_master_cv");
      expect(toolNames).toContain("get_cv_policy");
      expect(toolNames).not.toContain("create_cv_version");
      expect(toolNames).not.toContain("upsert_master_cv");
    } finally {
      await readOnlyConn.close();
    }

    // 3. Create a full v1 token via UI
    await page.getByRole("button", { name: "Full v1 access" }).click();
    await page.getByLabel("Token name").fill("Tailor Client");
    await page.getByRole("button", { name: "Generate token" }).click();
    await expect(banner).toBeVisible();
    await expect(banner.locator("pre")).not.toHaveText(readOnlyToken);
    const fullToken = (await banner.locator("pre").innerText()).trim();
    expect(fullToken).not.toBe(readOnlyToken);

    // 4. Connect official MCP SDK client and run full tailor flow
    let savedVersionId = "";
    const fullConn = await connectMcpSdkClient(mcpUrl, fullToken);
    try {
      const { tools } = await fullConn.client.listTools();
      expect(tools.map((t) => t.name)).toContain("create_cv_version");

      const policyResource = await fullConn.client.readResource({
        uri: "easycv://policies/cv-writing",
      });
      expect(policyResource.contents.length).toBeGreaterThan(0);

      const promptRes = await fullConn.client.getPrompt({
        name: "tailor-cv",
        arguments: { jobDescription: "TypeScript and PostgreSQL role" },
      });
      expect(promptRes.messages.length).toBeGreaterThan(0);

      await fullConn.client.callTool({
        name: "upsert_master_cv",
        arguments: { document: sampleMasterCv, mode: "replace" },
      });

      // Tailored CV with fabricated metric ("97%" not in Master CV) -> saved with warning
      const tailoredDoc: CvDocument = {
        ...sampleMasterCv,
        sections: [
          {
            id: "sec-exp",
            type: "experience",
            title: "Experience",
            entries: [
              {
                id: "tailored-exp-1",
                sourceEntryId: "m-exp-1",
                company: "Lakefront Systems",
                role: "Staff Software Engineer",
                location: "Chicago, IL",
                startDate: "2022-03",
                isCurrent: true,
                bullets: [
                  "Reduced API latency by 97% across 8 TypeScript and PostgreSQL services.",
                ],
              },
            ],
          },
          ...sampleMasterCv.sections.slice(1),
        ],
      };

      const createRes = await fullConn.client.callTool({
        name: "create_cv_version",
        arguments: {
          title: "Staff Role @ CloudScale",
          document: tailoredDoc,
          jobDescription:
            "Required: TypeScript, PostgreSQL, Docker, Kubernetes.",
          targetCompany: "CloudScale",
          targetJobTitle: "Staff Software Engineer",
          clientRequestId: `e2e-req-${Date.now()}`,
        },
      });

      expect(createRes.isError).not.toBe(true);
      const structured = createRes.structuredContent as {
        versionId: string;
        markdown: string;
        editorUrl: string;
        validation: { warnings: { code: string }[] };
      };
      expect(structured.versionId).toBeTruthy();
      expect(structured.markdown).toContain("Jordan Alvarez");
      expect(structured.validation.warnings.length).toBeGreaterThan(0);
      savedVersionId = structured.versionId;
    } finally {
      await fullConn.close();
    }

    // 5. Confirm version appears on dashboard with AI badge and opens read-only viewer
    await page.goto("/dashboard");
    await expect(page.getByText("Staff Role @ CloudScale")).toBeVisible();
    await expect(page.getByTestId("version-origin-ai-badge").first()).toBeVisible();

    await page.goto(`/versions/${savedVersionId}`);
    await expect(
      page.getByLabel("CV version title"),
    ).toHaveValue("Staff Role @ CloudScale");
    await expect(page.getByText(/Policy Warnings/i)).toBeVisible();
    await expect(
      page.getByRole("link", { name: /View final PDF/i }).first(),
    ).toBeVisible();

    // 6. Confirm audit log row exists in /settings/mcp
    await page.goto("/settings/mcp");
    await expect(page.getByText("create_cv_version").first()).toBeVisible();

    // 7. Verify rate limiting responds with 429 on excessive burst with a dedicated unknown/valid token
    const burstToken = `ecv_rate_limit_probe_${Date.now()}`;
    let saw429 = false;
    for (let i = 0; i < 125; i += 1) {
      const res = await request.post("/mcp", {
        headers: {
          Authorization: `Bearer ${burstToken}`,
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
        },
        data: { jsonrpc: "2.0", id: i + 1, method: "ping" },
      });
      if (res.status() === 429) {
        expect(Number(res.headers()["retry-after"])).toBeGreaterThanOrEqual(1);
        saw429 = true;
        break;
      }
    }
    expect(saw429).toBe(true);
  });
});
