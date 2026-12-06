import { describe, expect, it } from "vitest";
import { z } from "zod";
import { MCP_TOOLS, getToolByName, listToolsForScopes } from "@/lib/mcp/tools";
import { MCP_SCOPES } from "@/lib/mcp/scopes";

describe("MCP tool registry", () => {
  it("exposes the planned tools in deterministic order", () => {
    expect(MCP_TOOLS.map((tool) => tool.name)).toEqual([
      "get_account",
      "get_cv_policy",
      "get_master_cv",
      "upsert_master_cv",
      "analyze_job_description",
      "score_cv",
      "validate_cv",
      "list_cv_versions",
      "get_cv_version",
      "create_cv_version",
      "update_cv_version",
      "render_cv_pdf",
      "create_cover_letter",
      "list_cover_letters",
      "get_cover_letter",
      "update_cover_letter",
      "render_cover_letter_pdf",
      "upsert_job",
      "list_jobs",
      "get_job",
      "upsert_job_task",
    ]);
  });

  it("gives every tool a unique name, description, schema and annotations", () => {
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(30);
      expect(tool.argsSchema).toBeDefined();
      expect(tool.annotations.destructiveHint).toBe(false);
      expect(tool.annotations.openWorldHint).toBe(false);
    }
  });

  it("only requires scopes from the v1 scope list", () => {
    for (const tool of MCP_TOOLS) {
      for (const scope of tool.requiredScopes) {
        expect(MCP_SCOPES).toContain(scope);
      }
    }
  });

  it("marks read tools with readOnlyHint and write tools without", () => {
    const readNames = [
      "get_account",
      "get_cv_policy",
      "get_master_cv",
      "analyze_job_description",
      "score_cv",
      "validate_cv",
      "list_cv_versions",
      "get_cv_version",
      "render_cv_pdf",
      "list_cover_letters",
      "get_cover_letter",
      "render_cover_letter_pdf",
      "list_jobs",
      "get_job",
    ];
    for (const tool of MCP_TOOLS) {
      if (readNames.includes(tool.name)) {
        expect(tool.annotations.readOnlyHint, tool.name).toBe(true);
      } else {
        expect(tool.annotations.readOnlyHint, tool.name).toBeUndefined();
      }
    }
  });

  it("filters tools by token scopes", () => {
    const allScopes = [...MCP_SCOPES];
    expect(listToolsForScopes(allScopes)).toHaveLength(MCP_TOOLS.length);

    const masterReader = listToolsForScopes(["master:read"]);
    expect(masterReader.map((t) => t.name)).toEqual([
      "get_account",
      "get_cv_policy",
      "get_master_cv",
      "analyze_job_description",
      "score_cv",
      "validate_cv",
    ]);

    const versionsWriter = listToolsForScopes(["versions:read", "versions:write"]);
    expect(versionsWriter.map((t) => t.name)).toContain("create_cv_version");
    expect(versionsWriter.map((t) => t.name)).not.toContain("upsert_master_cv");

    expect(listToolsForScopes([]).map((t) => t.name)).toEqual([
      "get_account",
      "get_cv_policy",
      "analyze_job_description",
      "score_cv",
      "validate_cv",
    ]);
  });

  it("looks tools up by name", () => {
    expect(getToolByName("create_cv_version")?.name).toBe("create_cv_version");
    expect(getToolByName("nope")).toBeUndefined();
  });

  it("converts every tool input schema to JSON Schema for tools/list", () => {
    for (const tool of MCP_TOOLS) {
      const json = z.toJSONSchema(tool.argsSchema, { io: "input" });
      expect(json.type, tool.name).toBe("object");
    }
  });
});
