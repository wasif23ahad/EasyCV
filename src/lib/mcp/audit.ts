/**
 * Audit logging for MCP tool calls. Every tool call writes one row the user
 * can see in the dashboard. Writes are best-effort: a database hiccup must
 * never break a tool call, so failures are swallowed after logging locally.
 */

import { db } from "@/lib/db";
import { mcpAuditLog } from "@/lib/db/schema";

export type McpAuditStatus = "ok" | "error" | "denied";

export interface McpAuditEntry {
  userId: string;
  mcpTokenId?: string | null;
  toolName: string;
  status: McpAuditStatus;
  summary?: string | null;
  durationMs?: number | null;
}

const SUMMARY_MAX_LENGTH = 200;

export function truncateSummary(summary: string | null | undefined): string | null {
  if (!summary) {
    return null;
  }
  const flat = summary.replace(/\s+/g, " ").trim();
  return flat.length > SUMMARY_MAX_LENGTH ? `${flat.slice(0, SUMMARY_MAX_LENGTH - 1)}…` : flat;
}

export async function writeMcpAuditLog(entry: McpAuditEntry): Promise<void> {
  try {
    await db.insert(mcpAuditLog).values({
      userId: entry.userId,
      mcpTokenId: entry.mcpTokenId ?? null,
      toolName: entry.toolName,
      status: entry.status,
      summary: truncateSummary(entry.summary),
      durationMs: entry.durationMs ?? null,
    });
  } catch (error) {
    console.error(
      `[mcp-audit] failed to persist audit row for tool ${entry.toolName}:`,
      error instanceof Error ? error.name : "UnknownError",
    );
  }
}
