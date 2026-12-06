import { describe, expect, it } from "vitest";
import { getServerEnv } from "./env";

describe("getServerEnv", () => {
  it("returns valid defaults when optional local env vars are unset", () => {
    const env = getServerEnv();
    expect(env.DATABASE_URL).toContain("postgresql://");
    expect(env.BETTER_AUTH_SECRET.length).toBeGreaterThanOrEqual(32);
    expect(env.BETTER_AUTH_URL).toMatch(/^https?:\/\//);
    expect(env.NEXT_PUBLIC_APP_URL).toMatch(/^https?:\/\//);
  });
});
