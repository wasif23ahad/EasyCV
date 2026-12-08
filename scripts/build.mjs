import { spawnSync } from "node:child_process";
import "./build-worker.mjs";
const result = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], {
  stdio: "inherit", env: { ...process.env, EASYCV_BUILD_PHASE: "1" },
});
process.exit(result.status ?? 1);
