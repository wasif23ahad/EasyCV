/**
 * End-to-end scripted MCP tailor-flow test against the real SDK handler
 * (`createMcpHandler`) with DB calls mocked in-memory so the full lifecycle
 * is verified on every `npm run check`:
 *
 * 1. get_cv_policy -> returns policy v1 + rubric
 * 2. get_master_cv -> returns Master CV with entry IDs
 * 3. analyze_job_description + score_cv -> deterministic keywords & score
 * 4. create_cv_version with changed employer -> rejected (`isError: true`)
 * 5. create_cv_version with fabricated metric -> saved with warning, returns
 *    Markdown, plainText, and editorUrl
 * 6. create_cv_version replay with same clientRequestId -> idempotent return
 * 7. audit log recorded for every tool call
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CvDocument } from "@/lib/cv/schema";
import { MCP_SCOPES } from "@/lib/mcp/scopes";
import { resetRateLimits } from "@/lib/mcp/rate-limit";
import { generateMcpToken, hashMcpToken } from "@/lib/mcp/tokens";

const masterDocument: CvDocument = {
  schemaVersion: 1,
  basics: {
    fullName: "Samira Patel",
    headline: "Senior Backend Engineer",
    email: "samira.patel@example.com",
    phone: "+1 415 555 0199",
    location: "Austin, TX",
    links: [{ label: "GitHub", url: "https://github.com/samirapatel" }],
  },
  sections: [
    {
      id: "sec-exp",
      type: "experience",
      title: "Experience",
      entries: [
        {
          id: "master-exp-1",
          company: "Clearline Data",
          role: "Senior Backend Engineer",
          startDate: "2022-01",
          isCurrent: true,
          bullets: [
            "Reduced PostgreSQL query latency by 40% across 6 microservices using TypeScript and Node.js.",
            "Designed Docker and Kubernetes deployment pipelines for zero-downtime releases.",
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
          id: "master-edu-1",
          institution: "UT Austin",
          degree: "B.S.",
          field: "Computer Science",
          startDate: "2015-09",
          endDate: "2019-05",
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
          id: "master-sk-1",
          category: "Backend",
          skills: ["TypeScript", "PostgreSQL", "Docker", "Kubernetes"],
        },
      ],
    },
  ],
};

const savedVersions = new Map<string, Record<string, unknown>>();
const auditRows: Record<string, unknown>[] = [];

const queryMocks = vi.hoisted(() => ({
  findMcpTokenByHash: vi.fn(),
  touchMcpTokenLastUsed: vi.fn(),
  getMasterCvSnapshot: vi.fn(),
  findCvVersionByClientRequestId: vi.fn(),
  insertCvVersion: vi.fn(),
  listCvVersions: vi.fn(),
  getCvVersionRow: vi.fn(),
}));

vi.mock("@/lib/mcp/queries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/mcp/queries")>();
  return {
    ...actual,
    ...queryMocks,
  };
});

vi.mock("@/lib/mcp/audit", () => ({
  writeMcpAuditLog: vi.fn(async (entry: Record<string, unknown>) => {
    auditRows.push(entry);
  }),
  truncateSummary: (s: string | null | undefined) => s ?? null,
}));

import { authenticateMcpRequest, getMcpHttpHandler } from "@/lib/mcp/server";

const TOKEN = generateMcpToken().token;

async function callMcpTool<T = Record<string, unknown>>(
  name: string,
  args: Record<string, unknown>,
): Promise<{
  isError?: boolean;
  content: { type: string; text: string }[];
  structuredContent?: T;
}> {
  const request = new Request("http://127.0.0.1:3000/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: `Bearer ${TOKEN}`,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: Math.floor(Math.random() * 10_000),
      method: "tools/call",
      params: { name, arguments: args },
    }),
  });
  const auth = await authenticateMcpRequest(request);
  if (auth instanceof Response) {
    throw new Error(`Unexpected auth failure: ${auth.status}`);
  }
  const response = await getMcpHttpHandler().fetch(request, { authInfo: auth });
  const text = await response.text();
  const contentType = response.headers.get("content-type") ?? "";
  let payload: { result?: unknown; error?: unknown };
  if (contentType.includes("text/event-stream")) {
    const dataFrames = text
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);
    payload = JSON.parse(dataFrames[dataFrames.length - 1] ?? "{}") as {
      result?: unknown;
      error?: unknown;
    };
  } else {
    payload = JSON.parse(text) as { result?: unknown; error?: unknown };
  }
  if (!payload.result) {
    throw new Error(`Expected tool result, got: ${text}`);
  }
  return payload.result as {
    isError?: boolean;
    content: { type: string; text: string }[];
    structuredContent?: T;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  resetRateLimits();
  savedVersions.clear();
  auditRows.length = 0;

  queryMocks.findMcpTokenByHash.mockResolvedValue({
    id: "22222222-2222-4222-8222-222222222222",
    userId: "user-tailor",
    name: "Tailor Bot",
    tokenPrefix: "ecv_tailor01",
    tokenHash: hashMcpToken(TOKEN),
    scopes: [...MCP_SCOPES],
    lastUsedAt: null,
    expiresAt: null,
    revokedAt: null,
    createdAt: new Date(),
  });
  queryMocks.touchMcpTokenLastUsed.mockResolvedValue(undefined);
  queryMocks.getMasterCvSnapshot.mockResolvedValue({
    id: "33333333-3333-4333-8333-333333333333",
    document: masterDocument,
    templateId: "classic-clean",
    styleConfig: null,
    revision: 1,
    updatedAt: new Date(),
  });
  queryMocks.findCvVersionByClientRequestId.mockImplementation(
    async (_userId: string, clientRequestId: string) => {
      for (const row of savedVersions.values()) {
        if (row.clientRequestId === clientRequestId) {
          return row;
        }
      }
      return null;
    },
  );
  queryMocks.insertCvVersion.mockImplementation(
    async (input: Record<string, unknown>) => {
      const id = "44444444-4444-4444-8444-444444444444";
      const row = {
        id,
        revision: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...input,
      };
      savedVersions.set(id, row);
      return { ...row, created: true };
    },
  );
});

describe("MCP scripted tailor flow", () => {
  it("runs policy -> master CV -> JD analysis -> blocking error rejection -> warning-flagged save -> idempotent replay", async () => {
    const policy = await callMcpTool<{ policyVersion: string }>(
      "get_cv_policy",
      {},
    );
    expect(policy.isError).toBeUndefined();
    expect(policy.structuredContent?.policyVersion).toBe("1.0.0");

    const master = await callMcpTool<{ document: CvDocument }>(
      "get_master_cv",
      {},
    );
    expect(master.structuredContent?.document.basics.fullName).toBe(
      "Samira Patel",
    );

    const jdText =
      "Required: TypeScript, PostgreSQL, Kubernetes, Docker. 4+ years backend experience.";
    const jd = await callMcpTool<{ keywords: { term: string }[] }>(
      "analyze_job_description",
      { jobDescription: jdText },
    );
    expect(jd.structuredContent?.keywords.length).toBeGreaterThan(0);

    // 1. Blocking violation: changed employer name vs Master CV
    const tamperedEmployerDoc: CvDocument = {
      ...masterDocument,
      sections: [
        {
          id: "sec-exp",
          type: "experience",
          title: "Experience",
          entries: [
            {
              id: "tailored-exp-1",
              sourceEntryId: "master-exp-1",
              company: "Fake MegaCorp",
              role: "Senior Backend Engineer",
              startDate: "2022-01",
              isCurrent: true,
              bullets: [
                "Reduced PostgreSQL query latency by 40% across 6 microservices.",
              ],
            },
          ],
        },
        ...masterDocument.sections.slice(1),
      ],
    };

    const rejected = await callMcpTool("create_cv_version", {
      title: "Tampered Role",
      document: tamperedEmployerDoc,
      jobDescription: jdText,
    });
    expect(rejected.isError).toBe(true);
    expect(rejected.content[0]?.text).toContain("Blocking errors");
    expect(savedVersions.size).toBe(0);

    // 2. Fabricated metric warning (99% is not in Master CV entry): saved with warning
    const tailoredWithWarningDoc: CvDocument = {
      ...masterDocument,
      sections: [
        {
          id: "sec-exp",
          type: "experience",
          title: "Experience",
          entries: [
            {
              id: "tailored-exp-1",
              sourceEntryId: "master-exp-1",
              company: "Clearline Data",
              role: "Senior Backend Engineer",
              startDate: "2022-01",
              isCurrent: true,
              bullets: [
                "Reduced PostgreSQL query latency by 99% across 6 microservices using TypeScript.",
              ],
            },
          ],
        },
        ...masterDocument.sections.slice(1),
      ],
    };

    const saved = await callMcpTool<{
      versionId: string;
      created: boolean;
      markdown: string;
      plainText: string;
      editorUrl: string;
      validation: { warnings: { code: string }[] };
    }>("create_cv_version", {
      title: "Backend Role @ Acme",
      document: tailoredWithWarningDoc,
      jobDescription: jdText,
      targetCompany: "Acme",
      targetJobTitle: "Senior Backend Engineer",
      clientRequestId: "tailor-req-0001",
    });

    expect(saved.isError).toBeUndefined();
    expect(saved.structuredContent?.created).toBe(true);
    expect(saved.structuredContent?.markdown).toContain("Samira Patel");
    expect(saved.structuredContent?.plainText).toContain("Clearline Data");
    expect(saved.structuredContent?.editorUrl).toContain("/versions/");
    expect(
      saved.structuredContent?.validation.warnings.some((w) =>
        w.code.toLowerCase().includes("metric") ||
        w.code.toLowerCase().includes("number"),
      ),
    ).toBe(true);
    expect(savedVersions.size).toBe(1);

    // 3. Idempotent replay returns existing version without inserting a duplicate
    const replayed = await callMcpTool<{ versionId: string; created: boolean }>(
      "create_cv_version",
      {
        title: "Backend Role @ Acme",
        document: tailoredWithWarningDoc,
        clientRequestId: "tailor-req-0001",
      },
    );
    expect(replayed.structuredContent?.created).toBe(false);
    expect(replayed.structuredContent?.versionId).toBe(
      saved.structuredContent?.versionId,
    );
    expect(queryMocks.insertCvVersion).toHaveBeenCalledTimes(1);

    // 4. Every tool call wrote an audit row
    expect(auditRows.map((r) => r.toolName)).toEqual([
      "get_cv_policy",
      "get_master_cv",
      "analyze_job_description",
      "create_cv_version",
      "create_cv_version",
      "create_cv_version",
    ]);
  });
});
