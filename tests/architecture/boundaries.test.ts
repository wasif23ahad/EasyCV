import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const REPO_ROOT = path.resolve(__dirname, "../..");
const SRC_DIR = path.join(REPO_ROOT, "src");

function collectTsFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = path.join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      files.push(...collectTsFiles(fullPath));
    } else if (/\.(ts|tsx)$/.test(entry) && !entry.endsWith(".test.ts")) {
      files.push(fullPath);
    }
  }
  return files;
}

function extractImports(content: string): string[] {
  const results: string[] = [];
  const patterns = [
    /\bfrom\s+["']([^"']+)["']/g,
    /\bimport\s+["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of content.matchAll(pattern)) {
      const spec = match[1];
      if (spec) results.push(spec);
    }
  }
  return results;
}

describe("Architecture boundaries", () => {
  it("src/lib/cv/ stays pure TypeScript (no Next.js, Node, React, or DB imports)", () => {
    const cvDir = path.join(SRC_DIR, "lib", "cv");
    const forbidden: readonly RegExp[] = [
      /^next(\/|$)/,
      /^node:/,
      /^(fs|path|crypto|http|https|child_process|os|stream|net)$/,
      /^react(\/|$)/,
      /^drizzle-orm(\/|$)/,
      /^pg$/,
      /^@\/lib\/db(\/|$)/,
      /^@\/lib\/auth(\/|$)/,
      /^@\/lib\/pdf(\/|$)/,
      /^@\/lib\/mcp(\/|$)/,
    ];

    const violations: string[] = [];
    for (const file of collectTsFiles(cvDir)) {
      const rel = path.relative(REPO_ROOT, file);
      const imports = extractImports(readFileSync(file, "utf8"));
      for (const spec of imports) {
        if (forbidden.some((re) => re.test(spec))) {
          violations.push(`${rel}: forbidden import "${spec}"`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("src/components/cv/ never imports DB, auth, PDF, or MCP modules", () => {
    const cvComponentsDir = path.join(SRC_DIR, "components", "cv");
    const forbidden: readonly RegExp[] = [
      /^drizzle-orm(\/|$)/,
      /^pg$/,
      /^@\/lib\/db(\/|$)/,
      /^@\/lib\/auth(\/|$)/,
      /^@\/lib\/pdf(\/|$)/,
      /^@\/lib\/mcp(\/|$)/,
    ];

    const violations: string[] = [];
    for (const file of collectTsFiles(cvComponentsDir)) {
      const rel = path.relative(REPO_ROOT, file);
      const imports = extractImports(readFileSync(file, "utf8"));
      for (const spec of imports) {
        if (forbidden.some((re) => re.test(spec))) {
          violations.push(`${rel}: forbidden import "${spec}"`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("only src/lib/mcp/ and src/app/mcp/ import @modelcontextprotocol/sdk", () => {
    const violations: string[] = [];
    for (const file of collectTsFiles(SRC_DIR)) {
      const rel = path.relative(REPO_ROOT, file).replace(/\\/g, "/");
      if (rel.startsWith("src/lib/mcp/") || rel.startsWith("src/app/mcp/")) {
        continue;
      }
      const imports = extractImports(readFileSync(file, "utf8"));
      for (const spec of imports) {
        if (spec.startsWith("@modelcontextprotocol/")) {
          violations.push(`${rel}: MCP SDK imported outside MCP boundary`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("src/lib/ uses named exports only (no default exports)", () => {
    const libDir = path.join(SRC_DIR, "lib");
    const violations: string[] = [];

    for (const file of collectTsFiles(libDir)) {
      const rel = path.relative(REPO_ROOT, file);
      const content = readFileSync(file, "utf8");
      if (/\bexport\s+default\b/.test(content)) {
        violations.push(`${rel}: default export is forbidden in src/lib`);
      }
    }

    expect(violations).toEqual([]);
  });
});
