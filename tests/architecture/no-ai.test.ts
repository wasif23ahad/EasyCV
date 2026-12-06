import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const REPO_ROOT = path.resolve(__dirname, "../..");
const SRC_DIR = path.join(REPO_ROOT, "src");

const BANNED_PACKAGES: readonly RegExp[] = [
  /^openai$/,
  /^@openai\//,
  /^@anthropic-ai\//,
  /^ai$/,
  /^@ai-sdk\//,
  /^@google\/genai$/,
  /^@google\/generative-ai$/,
  /^@google-cloud\/vertexai$/,
  /^@vertexai\//,
  /^langchain$/,
  /^@langchain\//,
  /^llamaindex$/,
  /^ollama$/,
  /^cohere-ai$/,
  /^groq-sdk$/,
  /^mistralai$/,
  /^@mistralai\//,
  /^replicate$/,
  /^together-ai$/,
  /^@huggingface\/inference$/,
];

const BANNED_LLM_HOSTS: readonly RegExp[] = [
  /api\.openai\.com/i,
  /api\.anthropic\.com/i,
  /generativelanguage\.googleapis\.com/i,
  /api\.groq\.com/i,
  /api\.mistral\.ai/i,
  /api\.cohere\.ai/i,
];

function collectSourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = path.join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry)) {
      files.push(fullPath);
    }
  }
  return files;
}

function extractModuleSpecifiers(content: string): string[] {
  const specifiers: string[] = [];
  const patterns = [
    /\bfrom\s+["']([^"']+)["']/g,
    /\bimport\s+["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of content.matchAll(pattern)) {
      const spec = match[1];
      if (spec) specifiers.push(spec);
    }
  }
  return specifiers;
}

function isBannedPackage(name: string): boolean {
  return BANNED_PACKAGES.some((pattern) => pattern.test(name));
}

describe("Architecture rule: EasyCV has no AI of its own", () => {
  it("contains no banned AI/LLM dependencies in package.json", () => {
    const pkgRaw = readFileSync(path.join(REPO_ROOT, "package.json"), "utf8");
    const pkg = JSON.parse(pkgRaw) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
      optionalDependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };

    const allDeps = [
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.devDependencies ?? {}),
      ...Object.keys(pkg.optionalDependencies ?? {}),
      ...Object.keys(pkg.peerDependencies ?? {}),
    ];

    const violations = allDeps.filter(isBannedPackage);
    expect(violations).toEqual([]);
  });

  it("contains no banned AI/LLM imports or direct provider URLs under src/", () => {
    const files = collectSourceFiles(SRC_DIR);
    const violations: string[] = [];

    for (const file of files) {
      const content = readFileSync(file, "utf8");
      const rel = path.relative(REPO_ROOT, file);

      for (const spec of extractModuleSpecifiers(content)) {
        const pkgName = spec.startsWith("@")
          ? spec.split("/").slice(0, 2).join("/")
          : (spec.split("/")[0] ?? spec);
        if (isBannedPackage(pkgName) || isBannedPackage(spec)) {
          violations.push(`${rel}: banned import "${spec}"`);
        }
      }

      for (const hostPattern of BANNED_LLM_HOSTS) {
        if (hostPattern.test(content)) {
          violations.push(`${rel}: banned LLM API host matching ${hostPattern}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
