import "dotenv/config";
import { spawn } from "node:child_process";
import { validateDeploymentEnvironment } from "./deployment-config.mjs";
process.env.NODE_ENV = "production";
delete process.env.EASYCV_BUILD_PHASE;
try { validateDeploymentEnvironment(process.env); } catch (error) {
  console.error(error instanceof Error ? error.message : "Invalid production configuration");
  process.exit(1);
}
const target = process.env.EASYCV_STANDALONE === "1" ? ["server.js"] : ["node_modules/next/dist/bin/next", "start", ...process.argv.slice(2)];
const child = spawn(process.execPath, target, { stdio: "inherit", env: process.env });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("exit", code => process.exit(code ?? 1));
