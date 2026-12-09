import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/env", () => ({ getServerEnv: () => ({ BETTER_AUTH_URL: "http://127.0.0.1:3100", DATABASE_URL: "postgresql://fixture:fixture@localhost/fixture_test" }) }));
import { resolveInternalRenderBaseUrl } from "./render";
afterEach(() => vi.unstubAllEnvs());
describe("private render origin", () => {
  it("uses the configured origin when middleware normalizes the request host", () => {
    vi.stubEnv("INTERNAL_APP_URL", "");
    expect(resolveInternalRenderBaseUrl("http://localhost:3100/api/export")).toBe("http://127.0.0.1:3100");
    vi.stubEnv("INTERNAL_APP_URL", "http://app:3000");
    expect(resolveInternalRenderBaseUrl("http://localhost:3100/api/export")).toBe("http://app:3000");
  });
});
