import { beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyCvDocument } from "@/lib/cv/schema";
const mocks = vi.hoisted(() => ({ getCvVersionRow: vi.fn(), updateCvVersionRow: vi.fn(), getJobRow: vi.fn(), updateJobRow: vi.fn() }));
vi.mock("@/lib/mcp/queries", async (original) => ({ ...await original<typeof import("./queries")>(), ...mocks }));
import { getToolByName, type McpToolContext } from "./tools";
import { RevisionConflictError } from "./queries";
const context: McpToolContext = { userId: "fixture", tokenId: null, tokenName: "fixture", scopes: [], appUrl: "http://localhost" };
beforeEach(() => vi.clearAllMocks());
describe("MCP write integrity", () => {
  it("forwards the read revision to the atomic update when a concurrent writer wins", async () => {
    mocks.getCvVersionRow.mockResolvedValue({ id: "v", revision: 3, document: createEmptyCvDocument(), templateId: "classic-clean" });
    mocks.updateCvVersionRow.mockRejectedValue(new RevisionConflictError(4, 3));
    await expect(getToolByName("update_cv_version")!.handler(context, { versionId: "v", title: "Rename", expectedRevision: 3 })).rejects.toMatchObject({ status: 409 });
    expect(mocks.updateCvVersionRow).toHaveBeenCalledWith("fixture", "v", { title: "Rename" }, 3);
  });
  it("omitted job status preserves an interviewing application", async () => {
    mocks.getJobRow.mockResolvedValue({ id: "job", status: "interviewing" });
    mocks.updateJobRow.mockResolvedValue({ id: "job", status: "interviewing" });
    const outcome = await getToolByName("upsert_job")!.handler(context, { jobId: "job", company: "Fixture", role: "Engineer", notes: "Follow up" });
    expect(outcome.structured?.status).toBe("interviewing");
    expect(mocks.updateJobRow).toHaveBeenCalledWith("fixture", "job", { company: "Fixture", role: "Engineer", status: "interviewing", notes: "Follow up" });
  });
});
