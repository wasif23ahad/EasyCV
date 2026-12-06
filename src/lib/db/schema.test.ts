import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import {
  account,
  coverLetter,
  cvVersion,
  importJob,
  job,
  jobDocument,
  jobTask,
  masterCv,
  mcpAuditLog,
  mcpToken,
  pdfRender,
  schema,
  session,
  user,
  verification,
} from "./schema";

describe("Drizzle database schema", () => {
  it("defines all planned tables from docs/plan.md", () => {
    const tableNames = Object.values(schema).map(
      (table) => getTableConfig(table).name,
    );

    expect(tableNames).toEqual(
      expect.arrayContaining([
        "user",
        "session",
        "account",
        "verification",
        "master_cv",
        "cv_version",
        "cover_letter",
        "job",
        "job_document",
        "job_task",
        "import_job",
        "mcp_token",
        "mcp_audit_log",
        "pdf_render",
      ]),
    );
  });

  it("stores MCP tokens only as hashes (no raw token column)", () => {
    const cols = getTableConfig(mcpToken).columns.map((c) => c.name);
    expect(cols).toContain("token_hash");
    expect(cols).toContain("token_prefix");
    expect(cols).not.toContain("token");
    expect(cols).not.toContain("raw_token");
  });

  it("enforces one Master CV per user and links core tables to user", () => {
    const masterCols = getTableConfig(masterCv).columns;
    const userIdCol = masterCols.find((c) => c.name === "user_id");
    expect(userIdCol?.isUnique).toBe(true);

    const tablesWithUserFk = [
      session,
      account,
      masterCv,
      cvVersion,
      coverLetter,
      job,
      jobTask,
      importJob,
      mcpToken,
      mcpAuditLog,
      pdfRender,
    ];

    for (const table of tablesWithUserFk) {
      const fks = getTableConfig(table).foreignKeys;
      const referencesUser = fks.some(
        (fk) => getTableConfig(fk.reference().foreignTable).name === "user",
      );
      expect(referencesUser).toBe(true);
    }

    expect(getTableConfig(user).name).toBe("user");
    expect(getTableConfig(verification).name).toBe("verification");
    expect(getTableConfig(jobDocument).foreignKeys.length).toBeGreaterThanOrEqual(
      1,
    );
  });
});
