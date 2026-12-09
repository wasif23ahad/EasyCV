import "dotenv/config";
import { existsSync } from "node:fs";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PLAYWRIGHT_PORT ?? 3100);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${port}`;
const hasProdBuild = existsSync(path.join(__dirname, ".next", "BUILD_ID"));
const nextSubcommand = hasProdBuild && process.env.EASYCV_E2E_DEV !== "1" ? "start" : "dev";
const testDbUrl = new URL(process.env.EASYCV_TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? "postgresql://easycv:easycv@localhost:5432/easycv");
if (!process.env.EASYCV_TEST_DATABASE_URL) testDbUrl.pathname = "/easycv_test";
if (!/^[a-zA-Z0-9_]+_test$/.test(testDbUrl.pathname.slice(1))) throw new Error("E2E database must end in _test");
process.env.DATABASE_URL = testDbUrl.href;
process.env.EASYCV_STORAGE_DIR = path.join(__dirname, "storage", "e2e");
process.env.DOCUMENT_WORKER_URL = "http://127.0.0.1:3201";
process.env.WORKER_AUTH_SECRET = "isolated-e2e-worker-credential-32-characters";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [{
    command: "node .worker/server.mjs",
    url: "http://127.0.0.1:3201/health",
    reuseExistingServer: false,
    env: { NODE_ENV: "test", WORKER_PORT: "3201", WORKER_HOST: "127.0.0.1", WORKER_APP_ORIGIN: baseURL, WORKER_AUTH_SECRET: process.env.WORKER_AUTH_SECRET },
  }, {
    command: `node node_modules/next/dist/bin/next ${nextSubcommand} --hostname 127.0.0.1 --port ${port}`,
    url: `${baseURL}/api/health`,
    reuseExistingServer: !process.env.CI,
    stdout: "ignore",
    stderr: "ignore",
    timeout: 120_000,
    env: {
      ...process.env,
      EASYCV_DEPLOYMENT_MODE: "test",
      BETTER_AUTH_URL: baseURL,
      NEXT_PUBLIC_APP_URL: baseURL,
    },
  }],
});
