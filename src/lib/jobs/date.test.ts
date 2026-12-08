import { describe, expect, it } from "vitest";
import { optionalTaskDateSchema } from "./date";
import { upsertJobArgsSchema, upsertJobTaskArgsSchema } from "@/lib/mcp/schemas";
describe("job patch and due dates", () => {
  it("preserves an omitted job status and refuses invalid dates", () => {
    expect(upsertJobArgsSchema.parse({ company: "Fixture", role: "Engineer" }).status).toBeUndefined();
    for (const dueAt of ["yesterday", "2026-02-30", "2026-13-09", "2026-12-09T99:20:00Z"]) {
      expect(optionalTaskDateSchema.safeParse(dueAt).success).toBe(false);
      expect(upsertJobTaskArgsSchema.safeParse({ jobId: "11111111-1111-4111-8111-111111111111", title: "Follow up", dueAt }).success).toBe(false);
    }
    for (const dueAt of [undefined, null, "", "2026-12-09", "2026-12-09T12:00:00+06:00"]) expect(optionalTaskDateSchema.safeParse(dueAt).success).toBe(true);
  });
});
