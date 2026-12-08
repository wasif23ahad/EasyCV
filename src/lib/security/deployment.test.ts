import { describe, expect, it } from "vitest";
import { validateDeploymentEnvironment } from "../../../scripts/deployment-config.mjs";

const production = {
  NODE_ENV: "production", BETTER_AUTH_SECRET: "a-test-only-random-looking-secret-with-48-characters",
  DATABASE_URL: "postgresql://cv:strong-test-password@postgres/cv",
  BETTER_AUTH_URL: "https://cv.example.com", NEXT_PUBLIC_APP_URL: "https://cv.example.com",
  EMAIL_WEBHOOK_URL: "https://mail.example.com/send",
  WORKER_AUTH_SECRET: "a-separate-test-only-worker-secret-48-characters", DOCUMENT_WORKER_URL: "http://document-worker:3200",
};
describe("production deployment checks", () => {
  it("rejects missing/default secrets, insecure origins, default DB passwords and missing mail", () => {
    expect(validateDeploymentEnvironment(production)).toBe("production");
    for (const patch of [
      { BETTER_AUTH_SECRET: "" }, { BETTER_AUTH_SECRET: "dev-only-easycv-secret-key-change-in-production" },
      { BETTER_AUTH_URL: "http://cv.example.com" }, { NEXT_PUBLIC_APP_URL: "http://localhost:3000" },
      { EMAIL_WEBHOOK_URL: "" }, { DATABASE_URL: "postgresql://easycv:easycv@postgres/easycv" },
      { WORKER_AUTH_SECRET: "replace-with-a-separate-random-worker-credential" }, { WORKER_AUTH_SECRET: production.BETTER_AUTH_SECRET },
    ]) expect(() => validateDeploymentEnvironment({ ...production, ...patch })).toThrow();
  });
  it("permits secret-free image builds and explicitly local development", () => {
    expect(validateDeploymentEnvironment({ NODE_ENV: "production", EASYCV_BUILD_PHASE: "1" })).toBe("production");
    expect(validateDeploymentEnvironment({ NODE_ENV: "production", EASYCV_DEPLOYMENT_MODE: "development" })).toBe("development");
  });
});
