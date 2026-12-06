#!/usr/bin/env node

import { resolveMcpEndpoint, startStdioBridge } from "../src/bridge.mjs";

const apiKey = (process.env.EASYCV_API_KEY ?? "").trim();
if (!apiKey) {
  process.stderr.write(
    "[easycv-mcp] Missing EASYCV_API_KEY environment variable. Generate a token in EasyCV -> MCP & Tokens.\n",
  );
  process.exit(1);
}

let endpoint;
try {
  endpoint = resolveMcpEndpoint(process.env.EASYCV_URL);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`[easycv-mcp] ${message}\n`);
  process.exit(1);
}

startStdioBridge({ endpoint, apiKey });
