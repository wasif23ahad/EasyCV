import { describe, expect, it } from "vitest";
import { checkReadiness } from "./readiness";
describe("dependency readiness", () => {
  it("requires both PostgreSQL and the worker and tolerates dependency failures", async () => {
    expect((await checkReadiness(async () => 1, async () => true)).status).toBe("ok");
    expect(await checkReadiness(async () => { throw new Error("offline"); }, async () => true)).toMatchObject({ status: "unavailable", database: "unavailable" });
    expect(await checkReadiness(async () => 1, async () => false)).toMatchObject({ status: "unavailable", worker: "unavailable" });
  });
});
