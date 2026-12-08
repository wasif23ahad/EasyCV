/**
 * Database access for the MCP server. Tools stay thin: every read and write
 * lives here so the web app and the MCP server share one set of queries.
 *
 * All user-scoped queries filter by `userId` — a token never reaches another
 * account's rows.
 */

import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { versionPolicy } from "@/lib/documents/version-policy";
import { preserveSourceEntryIds } from "@/lib/cv/provenance";
import { ServiceError } from "@/lib/security/request";
import { db } from "@/lib/db";
import {
  coverLetter,
  cvVersion,
  importJob,
  job,
  jobDocument,
  jobTask,
  masterCv,
  mcpAuditLog,
  mcpToken,
  pdfRender,
  user,
  verification,
} from "@/lib/db/schema";
import { deleteCachedPdfByKey } from "@/lib/pdf/cache";
import {
  isJobStatus,
  type JobStatus,
  type TrackedJobSummary,
} from "@/lib/jobs/stats";
import {
  cvDocumentSchema,
  createEmptyCvDocument,
  type CvDocument,
} from "@/lib/cv/schema";
import { DEFAULT_TEMPLATE_ID } from "@/lib/cv/templates";
import { generateMcpToken } from "@/lib/mcp/tokens";
import { parseMcpScopes } from "@/lib/mcp/scopes";
import type { McpAuditStatus } from "@/lib/mcp/audit";

// ---------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------

export interface CreatedMcpToken {
  id: string;
  name: string;
  tokenPrefix: string;
  scopes: string[];
  createdAt: Date;
  expiresAt: Date | null;
  /** Full token, returned exactly once by the creation API. */
  token: string;
}

export async function createMcpToken(input: {
  userId: string;
  name: string;
  scopes: unknown;
  expiresAt?: Date | null;
}): Promise<CreatedMcpToken> {
  const generated = generateMcpToken();
  const scopes = parseMcpScopes(input.scopes);
  const rows = await db
    .insert(mcpToken)
    .values({
      userId: input.userId,
      name: input.name,
      tokenPrefix: generated.tokenPrefix,
      tokenHash: generated.tokenHash,
      scopes,
      expiresAt: input.expiresAt ?? null,
    })
    .returning();
  const row = rows[0];
  if (!row) {
    throw new Error("Failed to create MCP token: insert returned no row.");
  }

  return {
    id: row.id,
    name: row.name,
    tokenPrefix: row.tokenPrefix,
    scopes: row.scopes,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    token: generated.token,
  };
}

export interface McpTokenRecord {
  id: string;
  userId: string;
  name: string;
  tokenPrefix: string;
  tokenHash: string;
  scopes: string[];
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

export async function findMcpTokenByHash(
  tokenHash: string,
): Promise<McpTokenRecord | null> {
  const [row] = await db
    .select()
    .from(mcpToken)
    .where(and(eq(mcpToken.tokenHash, tokenHash), isNull(mcpToken.revokedAt)))
    .limit(1);
  return row ?? null;
}

export interface McpTokenListItem {
  id: string;
  name: string;
  tokenPrefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export async function listMcpTokens(userId: string): Promise<McpTokenListItem[]> {
  const rows = await db
    .select()
    .from(mcpToken)
    .where(eq(mcpToken.userId, userId))
    .orderBy(desc(mcpToken.createdAt));

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    tokenPrefix: row.tokenPrefix,
    scopes: row.scopes,
    lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    revokedAt: row.revokedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function revokeMcpToken(
  userId: string,
  tokenId: string,
): Promise<boolean> {
  const result = await db
    .update(mcpToken)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(mcpToken.id, tokenId),
        eq(mcpToken.userId, userId),
        isNull(mcpToken.revokedAt),
      ),
    )
    .returning({ id: mcpToken.id });
  return result.length > 0;
}

export async function touchMcpTokenLastUsed(tokenId: string): Promise<void> {
  try {
    await db
      .update(mcpToken)
      .set({ lastUsedAt: new Date() })
      .where(eq(mcpToken.id, tokenId));
  } catch (error) {
    console.error(
      "[mcp] failed to update lastUsedAt:",
      error instanceof Error ? error.message : error,
    );
  }
}

// ---------------------------------------------------------------------------
// Audit log
// ---------------------------------------------------------------------------

export async function writeAuditRow(input: {
  userId: string;
  mcpTokenId: string | null;
  toolName: string;
  status: McpAuditStatus;
  summary: string | null;
  durationMs: number | null;
}): Promise<void> {
  await db.insert(mcpAuditLog).values({
    userId: input.userId,
    mcpTokenId: input.mcpTokenId,
    toolName: input.toolName,
    status: input.status,
    summary: input.summary,
    durationMs: input.durationMs,
  });
}

export interface McpAuditListItem {
  id: string;
  toolName: string;
  status: string;
  summary: string | null;
  durationMs: number | null;
  createdAt: string;
}

export async function listRecentAuditLogs(
  userId: string,
  limit = 25,
): Promise<McpAuditListItem[]> {
  const rows = await db
    .select()
    .from(mcpAuditLog)
    .where(eq(mcpAuditLog.userId, userId))
    .orderBy(desc(mcpAuditLog.createdAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    toolName: row.toolName,
    status: row.status,
    summary: row.summary,
    durationMs: row.durationMs,
    createdAt: row.createdAt.toISOString(),
  }));
}

// ---------------------------------------------------------------------------
// Master CV
// ---------------------------------------------------------------------------

export interface MasterCvSnapshot {
  id: string | null;
  document: CvDocument;
  templateId: string;
  styleConfig: Record<string, unknown> | null;
  revision: number;
  updatedAt: Date | null;
}

export async function getMasterCvSnapshot(
  userId: string,
): Promise<MasterCvSnapshot> {
  const [row] = await db
    .select()
    .from(masterCv)
    .where(eq(masterCv.userId, userId))
    .limit(1);

  if (!row) {
    return {
      id: null,
      document: createEmptyCvDocument(),
      templateId: DEFAULT_TEMPLATE_ID,
      styleConfig: null,
      revision: 0,
      updatedAt: null,
    };
  }

  const parsed = cvDocumentSchema.safeParse(row.document);
  if (!parsed.success) {
    throw new Error(
      `Stored Master CV does not match schema v${row.schemaVersion}; re-save it from the editor.`,
    );
  }
  return {
    id: row.id,
    document: parsed.data,
    templateId: row.templateId || DEFAULT_TEMPLATE_ID,
    styleConfig: row.styleConfig ?? null,
    revision: row.revision,
    updatedAt: row.updatedAt,
  };
}

export class RevisionConflictError extends ServiceError {
  readonly currentRevision: number;
  constructor(currentRevision: number, expectedRevision: number) {
    super(409, "revision_conflict", `Revision conflict: current revision is ${currentRevision}, expected ${expectedRevision}.`, { currentRevision });
    this.name = "RevisionConflictError";
    this.currentRevision = currentRevision;
  }
}

export interface SavedMasterCv extends MasterCvSnapshot {
  created: boolean;
}

/**
 * Replace or merge the Master CV document. Merge keeps existing entries and
 * adds new ones; an incoming entry with an existing id replaces that entry.
 */
export async function saveMasterCvDocument(input: {
  userId: string;
  document: CvDocument;
  mode: "replace" | "merge";
  expectedRevision?: number;
  templateId?: string;
  styleConfig?: Record<string, unknown> | null;
}): Promise<SavedMasterCv> {
  input.document = cvDocumentSchema.parse(input.document);
  const existing = await getMasterCvSnapshot(input.userId);
  if (
    input.expectedRevision !== undefined &&
    existing.revision !== input.expectedRevision
  ) {
    throw new RevisionConflictError(existing.revision, input.expectedRevision);
  }

  const nextDocument =
    input.mode === "merge" && existing.id
      ? mergeCvDocuments(existing.document, input.document)
      : input.document;

  if (existing.id) {
    const rows = await db
      .update(masterCv)
      .set({
        document: nextDocument as unknown as Record<string, unknown>,
        ...(input.templateId !== undefined
          ? { templateId: input.templateId }
          : {}),
        ...(input.styleConfig !== undefined
          ? { styleConfig: input.styleConfig }
          : {}),
        revision: existing.revision + 1,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(masterCv.id, existing.id),
          eq(masterCv.revision, existing.revision),
        ),
      )
      .returning();
    const row = rows[0];
    if (!row) {
      const latest = await getMasterCvSnapshot(input.userId);
      throw new RevisionConflictError(
        latest.revision,
        input.expectedRevision ?? existing.revision,
      );
    }
    return {
      id: row.id,
      document: nextDocument,
      templateId: row.templateId || DEFAULT_TEMPLATE_ID,
      styleConfig: row.styleConfig ?? null,
      revision: row.revision,
      updatedAt: row.updatedAt,
      created: false,
    };
  }

  const rows = await db
    .insert(masterCv)
    .values({
      userId: input.userId,
      document: nextDocument as unknown as Record<string, unknown>,
      templateId: input.templateId ?? DEFAULT_TEMPLATE_ID,
      styleConfig: input.styleConfig ?? null,
    })
    .onConflictDoNothing({ target: masterCv.userId })
    .returning();
  const row = rows[0];
  if (!row) {
    const latest = await getMasterCvSnapshot(input.userId);
    throw new RevisionConflictError(latest.revision, input.expectedRevision ?? 0);
  }
  return {
    id: row.id,
    document: nextDocument,
    templateId: row.templateId || DEFAULT_TEMPLATE_ID,
    styleConfig: row.styleConfig ?? null,
    revision: row.revision,
    updatedAt: row.updatedAt,
    created: true,
  };
}

export async function deleteMasterCv(userId: string): Promise<boolean> {
  const result = await db
    .delete(masterCv)
    .where(eq(masterCv.userId, userId))
    .returning({ id: masterCv.id });
  return result.length > 0;
}

export function mergeCvDocuments(
  base: CvDocument,
  incoming: CvDocument,
): CvDocument {
  const mergedBasics: CvDocument["basics"] = { ...base.basics };
  for (const [key, value] of Object.entries(incoming.basics)) {
    if (Array.isArray(value) && value.length === 0) {
      continue;
    }
    if (value !== undefined && value !== null && value !== "") {
      (mergedBasics as Record<string, unknown>)[key] = value;
    }
  }

  const baseIds = new Set(base.sections.map((s) => s.id));
  const baseCountByType = new Map<string, number>();
  for (const s of base.sections) {
    baseCountByType.set(s.type, (baseCountByType.get(s.type) ?? 0) + 1);
  }
  const mergedSections: CvDocument["sections"] = base.sections.map((s) => ({ ...s }));

  for (const incomingSection of incoming.sections) {
    const incomingTitleNorm = incomingSection.title.trim().toLowerCase();
    let index = mergedSections.findIndex((s) => s.id === incomingSection.id);
    if (index === -1) {
      index = mergedSections.findIndex(
        (s) =>
          s.type === incomingSection.type &&
          s.title.trim().toLowerCase() === incomingTitleNorm,
      );
    }
    if (index === -1 && (baseCountByType.get(incomingSection.type) ?? 0) === 1) {
      index = mergedSections.findIndex((s) => s.type === incomingSection.type);
    }
    if (index === -1) {
      mergedSections.push({ ...incomingSection });
      continue;
    }
    const target = mergedSections[index];
    if (!target) {
      continue;
    }
    if ("visible" in incomingSection) target.visible = incomingSection.visible;
    // Merge only ever mixes entries of the same section type, so the per-type
    // entry shapes agree; TS cannot see this through the discriminated union.
    const incomingEntries = incomingSection.entries as typeof target.entries;
    const incomingById = new Map(incomingEntries.map((e) => [e.id, e]));
    const existingIds = new Set(target.entries.map((t) => t.id));
    const kept = target.entries.map((e) => incomingById.get(e.id) ?? e);
    const appended = incomingEntries.filter((e) => !existingIds.has(e.id));
    target.entries = [...kept, ...appended] as typeof target.entries;
  }

  // Preserve base order for existing sections, appending new sections at the end.
  const ordered = mergedSections.filter((s) => baseIds.has(s.id));
  const appended = mergedSections.filter((s) => !baseIds.has(s.id));

  return {
    schemaVersion: base.schemaVersion,
    basics: mergedBasics,
    sections: [...ordered, ...appended],
  };
}

// ---------------------------------------------------------------------------
// CV versions
// ---------------------------------------------------------------------------

export type CvVersionRow = typeof cvVersion.$inferSelect;

export async function findCvVersionByClientRequestId(
  userId: string,
  clientRequestId: string,
): Promise<CvVersionRow | null> {
  const [row] = await db
    .select()
    .from(cvVersion)
    .where(
      and(
        eq(cvVersion.userId, userId),
        eq(cvVersion.clientRequestId, clientRequestId),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function insertCvVersion(input: {
  userId: string;
  title: string;
  document: CvDocument;
  templateId: string;
  styleConfig?: Record<string, unknown> | null;
  origin: "user" | "ai";
  policyVersion: string | null;
  validationWarnings: unknown[] | null;
  scoreSnapshot: Record<string, unknown> | null;
  targetJobTitle: string | null;
  targetCompany: string | null;
  clientRequestId: string | null;
  jobDescription?: string;
}): Promise<CvVersionRow & { created: boolean }> {
  const policy = versionPolicy(input.document, (await getMasterCvSnapshot(input.userId)).document, input.templateId, input.jobDescription);
  const rows = await db
    .insert(cvVersion)
    .values({
      userId: input.userId,
      title: input.title,
      document: input.document as unknown as Record<string, unknown>,
      templateId: input.templateId,
      styleConfig: input.styleConfig ?? null,
      origin: input.origin,
      ...policy,
      targetJobTitle: input.targetJobTitle,
      targetCompany: input.targetCompany,
      clientRequestId: input.clientRequestId,
    })
    .onConflictDoNothing({ target: [cvVersion.userId, cvVersion.clientRequestId] })
    .returning();
  const row = rows[0];
  if (!row) {
    if (input.clientRequestId) {
      const existing = await findCvVersionByClientRequestId(input.userId, input.clientRequestId);
      if (existing) return { ...existing, created: false };
    }
    throw new Error("Failed to create CV version: insert returned no row.");
  }
  return { ...row, created: true };
}

export async function listCvVersions(
  userId: string,
  limit = 50,
): Promise<CvVersionRow[]> {
  return db
    .select()
    .from(cvVersion)
    .where(eq(cvVersion.userId, userId))
    .orderBy(desc(cvVersion.createdAt))
    .limit(limit);
}

export async function getCvVersionRow(
  userId: string,
  versionId: string,
): Promise<CvVersionRow | null> {
  const [row] = await db
    .select()
    .from(cvVersion)
    .where(and(eq(cvVersion.userId, userId), eq(cvVersion.id, versionId)))
    .limit(1);
  return row ?? null;
}

export interface CvVersionPatch {
  title?: string;
  document?: CvDocument;
  templateId?: string;
  styleConfig?: Record<string, unknown> | null;
  validationWarnings?: unknown[] | null;
  scoreSnapshot?: Record<string, unknown> | null;
}

export async function updateCvVersionRow(
  userId: string,
  versionId: string,
  patch: CvVersionPatch,
  expectedRevision?: number,
): Promise<CvVersionRow> {
  const current = await getCvVersionRow(userId, versionId);
  if (!current) {
    throw new Error("CV version not found.");
  }
  if (expectedRevision !== undefined && current.revision !== expectedRevision) {
    throw new RevisionConflictError(current.revision, expectedRevision);
  }

  if (patch.document) patch.document = preserveSourceEntryIds(cvDocumentSchema.parse(current.document), cvDocumentSchema.parse(patch.document));
  const policy = patch.document !== undefined || patch.templateId !== undefined
    ? versionPolicy(patch.document ?? cvDocumentSchema.parse(current.document), (await getMasterCvSnapshot(userId)).document, patch.templateId ?? current.templateId)
    : {};

  const rows = await db
    .update(cvVersion)
    .set({
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.document !== undefined
        ? { document: patch.document as unknown as Record<string, unknown> }
        : {}),
      ...(patch.templateId !== undefined ? { templateId: patch.templateId } : {}),
      ...(patch.styleConfig !== undefined ? { styleConfig: patch.styleConfig } : {}),
      ...(patch.validationWarnings !== undefined
        ? { validationWarnings: patch.validationWarnings }
        : {}),
      ...(patch.scoreSnapshot !== undefined
        ? { scoreSnapshot: patch.scoreSnapshot }
        : {}),
      ...policy,
      revision: current.revision + 1,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(cvVersion.userId, userId),
        eq(cvVersion.id, versionId),
        eq(cvVersion.revision, current.revision),
      ),
    )
    .returning();
  const row = rows[0];
  if (!row) {
    const latest = await getCvVersionRow(userId, versionId);
    throw new RevisionConflictError(
      latest?.revision ?? current.revision + 1,
      expectedRevision ?? current.revision,
    );
  }
  return row;
}

export async function deleteCvVersionRow(
  userId: string,
  versionId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(cvVersion)
    .where(and(eq(cvVersion.userId, userId), eq(cvVersion.id, versionId)))
    .returning({ id: cvVersion.id });
  return deleted.length > 0;
}

// ---------------------------------------------------------------------------
// Cover letters (minimal v1 storage; formal builder arrives in milestone 7)
// ---------------------------------------------------------------------------

export type CoverLetterRow = typeof coverLetter.$inferSelect;

export async function findCoverLetterByClientRequestId(
  userId: string,
  clientRequestId: string,
): Promise<CoverLetterRow | null> {
  const [row] = await db
    .select()
    .from(coverLetter)
    .where(
      and(
        eq(coverLetter.userId, userId),
        eq(coverLetter.clientRequestId, clientRequestId),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function insertCoverLetter(input: {
  userId: string;
  title: string;
  templateId?: string;
  content: Record<string, unknown>;
  styleConfig?: Record<string, unknown> | null;
  cvVersionId: string | null;
  origin: "user" | "ai";
  clientRequestId: string | null;
}): Promise<CoverLetterRow & { created: boolean }> {
  const rows = await db
    .insert(coverLetter)
    .values({
      userId: input.userId,
      title: input.title,
      templateId: input.templateId ?? "classic-clean",
      content: input.content,
      styleConfig: input.styleConfig ?? null,
      cvVersionId: input.cvVersionId,
      origin: input.origin,
      clientRequestId: input.clientRequestId,
    })
    .onConflictDoNothing({ target: [coverLetter.userId, coverLetter.clientRequestId] })
    .returning();
  const row = rows[0];
  if (!row) {
    if (input.clientRequestId) {
      const existing = await findCoverLetterByClientRequestId(input.userId, input.clientRequestId);
      if (existing) return { ...existing, created: false };
    }
    throw new Error("Failed to create cover letter: insert returned no row.");
  }
  return { ...row, created: true };
}

export async function listCoverLetters(
  userId: string,
  limit = 50,
): Promise<CoverLetterRow[]> {
  return db
    .select()
    .from(coverLetter)
    .where(eq(coverLetter.userId, userId))
    .orderBy(desc(coverLetter.updatedAt))
    .limit(limit);
}

export async function getCoverLetterRow(
  userId: string,
  coverLetterId: string,
): Promise<CoverLetterRow | null> {
  const [row] = await db
    .select()
    .from(coverLetter)
    .where(
      and(eq(coverLetter.userId, userId), eq(coverLetter.id, coverLetterId)),
    )
    .limit(1);
  return row ?? null;
}

export interface CoverLetterPatch {
  title?: string;
  templateId?: string;
  content?: Record<string, unknown>;
  styleConfig?: Record<string, unknown> | null;
  cvVersionId?: string | null;
}

export async function updateCoverLetterRow(
  userId: string,
  coverLetterId: string,
  patch: CoverLetterPatch,
  expectedRevision?: number,
): Promise<CoverLetterRow> {
  const current = await getCoverLetterRow(userId, coverLetterId);
  if (!current) {
    throw new Error("Cover letter not found.");
  }
  if (expectedRevision !== undefined && current.revision !== expectedRevision) {
    throw new RevisionConflictError(current.revision, expectedRevision);
  }

  const rows = await db
    .update(coverLetter)
    .set({
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.templateId !== undefined ? { templateId: patch.templateId } : {}),
      ...(patch.content !== undefined ? { content: patch.content } : {}),
      ...(patch.styleConfig !== undefined
        ? { styleConfig: patch.styleConfig }
        : {}),
      ...(patch.cvVersionId !== undefined
        ? { cvVersionId: patch.cvVersionId }
        : {}),
      revision: current.revision + 1,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(coverLetter.userId, userId),
        eq(coverLetter.id, coverLetterId),
        eq(coverLetter.revision, current.revision),
      ),
    )
    .returning();
  const row = rows[0];
  if (!row) {
    const latest = await getCoverLetterRow(userId, coverLetterId);
    throw new RevisionConflictError(
      latest?.revision ?? current.revision + 1,
      expectedRevision ?? current.revision,
    );
  }
  return row;
}

export async function deleteCoverLetterRow(
  userId: string,
  coverLetterId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(coverLetter)
    .where(
      and(eq(coverLetter.userId, userId), eq(coverLetter.id, coverLetterId)),
    )
    .returning({ id: coverLetter.id });
  return deleted.length > 0;
}

// ---------------------------------------------------------------------------
// Jobs (minimal v1 storage; full tracker arrives in milestone 8)
// ---------------------------------------------------------------------------

export type JobRow = typeof job.$inferSelect;

export async function getJobRow(userId: string, jobId: string): Promise<JobRow | null> {
  const [row] = await db
    .select()
    .from(job)
    .where(and(eq(job.userId, userId), eq(job.id, jobId)))
    .limit(1);
  return row ?? null;
}

export async function insertJobRow(input: {
  userId: string;
  company: string;
  role: string;
  status: string;
  location: string | null;
  url: string | null;
  salaryRange: string | null;
  description: string | null;
  notes: string | null;
  appliedAt: Date | null;
}): Promise<JobRow> {
  const rows = await db
    .insert(job)
    .values({
      userId: input.userId,
      company: input.company,
      role: input.role,
      status: input.status,
      location: input.location,
      url: input.url,
      salaryRange: input.salaryRange,
      description: input.description,
      notes: input.notes,
      appliedAt: input.appliedAt,
    })
    .returning();
  const row = rows[0];
  if (!row) {
    throw new Error("Failed to create job: insert returned no row.");
  }
  return row;
}

export async function updateJobRow(
  userId: string,
  jobId: string,
  patch: Partial<{
    company: string;
    role: string;
    status: string;
    location: string | null;
    url: string | null;
    salaryRange: string | null;
    description: string | null;
    notes: string | null;
    appliedAt: Date | null;
  }>,
): Promise<JobRow> {
  const rows = await db
    .update(job)
    .set({ ...patch, updatedAt: new Date() })
    .where(and(eq(job.userId, userId), eq(job.id, jobId)))
    .returning();
  const row = rows[0];
  if (!row) {
    throw new Error("Job not found.");
  }
  return row;
}

export async function listJobRows(
  userId: string,
  options?: { status?: string; limit?: number },
): Promise<JobRow[]> {
  const where = options?.status
    ? and(eq(job.userId, userId), eq(job.status, options.status))
    : eq(job.userId, userId);
  return db
    .select()
    .from(job)
    .where(where)
    .orderBy(desc(job.updatedAt))
    .limit(options?.limit ?? 100);
}

export async function linkJobDocument(input: {
  jobId: string;
  cvVersionId: string | null;
  coverLetterId: string | null;
}): Promise<void> {
  if (!input.cvVersionId && !input.coverLetterId) {
    return;
  }
  const existing = await db
    .select({ cvVersionId: jobDocument.cvVersionId, coverLetterId: jobDocument.coverLetterId })
    .from(jobDocument)
    .where(eq(jobDocument.jobId, input.jobId));
  const hasSameLink = existing.some(
    (link) =>
      (link.cvVersionId ?? null) === (input.cvVersionId ?? null) &&
      (link.coverLetterId ?? null) === (input.coverLetterId ?? null),
  );
  if (hasSameLink) {
    return;
  }
  await db.insert(jobDocument).values({
    jobId: input.jobId,
    cvVersionId: input.cvVersionId,
    coverLetterId: input.coverLetterId,
  });
}

export async function unlinkJobDocument(
  userId: string,
  jobId: string,
  linkId: string,
): Promise<boolean> {
  const ownedJob = await getJobRow(userId, jobId);
  if (!ownedJob) return false;
  const deleted = await db
    .delete(jobDocument)
    .where(and(eq(jobDocument.id, linkId), eq(jobDocument.jobId, jobId)))
    .returning({ id: jobDocument.id });
  return deleted.length > 0;
}

export async function deleteJobRow(
  userId: string,
  jobId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(job)
    .where(and(eq(job.userId, userId), eq(job.id, jobId)))
    .returning({ id: job.id });
  return deleted.length > 0;
}

export type JobTaskRow = typeof jobTask.$inferSelect;

export async function insertJobTask(input: {
  userId: string;
  jobId: string;
  title: string;
  dueAt?: Date | null;
}): Promise<JobTaskRow> {
  const rows = await db
    .insert(jobTask)
    .values({
      userId: input.userId,
      jobId: input.jobId,
      title: input.title,
      dueAt: input.dueAt ?? null,
    })
    .returning();
  const row = rows[0];
  if (!row) {
    throw new Error("Failed to create job task: insert returned no row.");
  }
  return row;
}

export async function updateJobTask(
  userId: string,
  jobId: string,
  taskId: string,
  patch: Partial<{ title: string; dueAt: Date | null; completed: boolean }>,
): Promise<JobTaskRow | null> {
  const [row] = await db
    .update(jobTask)
    .set({ ...patch, updatedAt: new Date() })
    .where(
      and(
        eq(jobTask.id, taskId),
        eq(jobTask.jobId, jobId),
        eq(jobTask.userId, userId),
      ),
    )
    .returning();
  return row ?? null;
}

export async function deleteJobTask(
  userId: string,
  jobId: string,
  taskId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(jobTask)
    .where(
      and(
        eq(jobTask.id, taskId),
        eq(jobTask.jobId, jobId),
        eq(jobTask.userId, userId),
      ),
    )
    .returning({ id: jobTask.id });
  return deleted.length > 0;
}

function toJobStatus(raw: string): JobStatus {
  return isJobStatus(raw) ? raw : "wishlist";
}

export async function listJobsWithDetails(
  userId: string,
  options?: { status?: string; limit?: number },
): Promise<TrackedJobSummary[]> {
  const rows = await listJobRows(userId, options);
  if (rows.length === 0) return [];

  const jobIds = rows.map((r) => r.id);
  const [links, tasks] = await Promise.all([
    db
      .select()
      .from(jobDocument)
      .where(inArray(jobDocument.jobId, jobIds))
      .orderBy(asc(jobDocument.createdAt)),
    db
      .select()
      .from(jobTask)
      .where(and(eq(jobTask.userId, userId), inArray(jobTask.jobId, jobIds)))
      .orderBy(asc(jobTask.completed), asc(jobTask.createdAt)),
  ]);

  const linksByJob = new Map<string, TrackedJobSummary["linkedDocuments"]>();
  for (const link of links) {
    const arr = linksByJob.get(link.jobId) ?? [];
    arr.push({
      id: link.id,
      cvVersionId: link.cvVersionId ?? null,
      coverLetterId: link.coverLetterId ?? null,
    });
    linksByJob.set(link.jobId, arr);
  }

  const tasksByJob = new Map<string, TrackedJobSummary["tasks"]>();
  for (const t of tasks) {
    const arr = tasksByJob.get(t.jobId) ?? [];
    arr.push({
      id: t.id,
      jobId: t.jobId,
      title: t.title,
      dueAt: t.dueAt?.toISOString() ?? null,
      completed: t.completed,
      createdAt: t.createdAt.toISOString(),
    });
    tasksByJob.set(t.jobId, arr);
  }

  return rows.map((row) => ({
    id: row.id,
    company: row.company,
    role: row.role,
    status: toJobStatus(row.status),
    location: row.location ?? null,
    url: row.url ?? null,
    salaryRange: row.salaryRange ?? null,
    description: row.description ?? null,
    notes: row.notes ?? null,
    appliedAt: row.appliedAt?.toISOString() ?? null,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    linkedDocuments: linksByJob.get(row.id) ?? [],
    tasks: tasksByJob.get(row.id) ?? [],
  }));
}

export async function getJobWithDetails(
  userId: string,
  jobId: string,
): Promise<TrackedJobSummary | null> {
  const row = await getJobRow(userId, jobId);
  if (!row) return null;

  const [links, tasks] = await Promise.all([
    db
      .select()
      .from(jobDocument)
      .where(eq(jobDocument.jobId, jobId))
      .orderBy(asc(jobDocument.createdAt)),
    db
      .select()
      .from(jobTask)
      .where(and(eq(jobTask.userId, userId), eq(jobTask.jobId, jobId)))
      .orderBy(asc(jobTask.completed), asc(jobTask.createdAt)),
  ]);

  return {
    id: row.id,
    company: row.company,
    role: row.role,
    status: toJobStatus(row.status),
    location: row.location ?? null,
    url: row.url ?? null,
    salaryRange: row.salaryRange ?? null,
    description: row.description ?? null,
    notes: row.notes ?? null,
    appliedAt: row.appliedAt?.toISOString() ?? null,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    linkedDocuments: links.map((link) => ({
      id: link.id,
      cvVersionId: link.cvVersionId ?? null,
      coverLetterId: link.coverLetterId ?? null,
    })),
    tasks: tasks.map((t) => ({
      id: t.id,
      jobId: t.jobId,
      title: t.title,
      dueAt: t.dueAt?.toISOString() ?? null,
      completed: t.completed,
      createdAt: t.createdAt.toISOString(),
    })),
  };
}

// ---------------------------------------------------------------------------
// Account summary
// ---------------------------------------------------------------------------

export interface McpAccountSummary {
  hasMasterCv: boolean;
  cvVersionCount: number;
  coverLetterCount: number;
  jobCount: number;
}

export async function getAccountSummary(
  userId: string,
): Promise<McpAccountSummary> {
  const [master] = await db
    .select({ id: masterCv.id })
    .from(masterCv)
    .where(eq(masterCv.userId, userId))
    .limit(1);
  const [versions] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(cvVersion)
    .where(eq(cvVersion.userId, userId));
  const [letters] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(coverLetter)
    .where(eq(coverLetter.userId, userId));
  const [jobs] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(job)
    .where(eq(job.userId, userId));

  return {
    hasMasterCv: Boolean(master),
    cvVersionCount: versions?.count ?? 0,
    coverLetterCount: letters?.count ?? 0,
    jobCount: jobs?.count ?? 0,
  };
}

export async function getUserName(userId: string): Promise<string | null> {
  const [row] = await db
    .select({ name: user.name })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return row?.name ?? null;
}

// ---------------------------------------------------------------------------
// Import jobs (Milestone 6)
// ---------------------------------------------------------------------------

export type ImportJobRow = typeof importJob.$inferSelect;

export async function insertImportJob(input: {
  userId: string;
  sourceType: "pdf" | "docx" | "paste";
  fileName: string | null;
  status: "pending" | "ready" | "applied" | "failed";
  parsedDocument: CvDocument | null;
  warnings: unknown[] | null;
  errorMessage?: string | null;
}): Promise<ImportJobRow> {
  const rows = await db
    .insert(importJob)
    .values({
      userId: input.userId,
      sourceType: input.sourceType,
      fileName: input.fileName,
      status: input.status,
      parsedDocument: input.parsedDocument
        ? (input.parsedDocument as unknown as Record<string, unknown>)
        : null,
      warnings: input.warnings,
      errorMessage: input.errorMessage ?? null,
    })
    .returning();
  const row = rows[0];
  if (!row) {
    throw new Error("Failed to create import job: insert returned no row.");
  }
  return row;
}

export async function getImportJobRow(
  userId: string,
  importJobId: string,
): Promise<ImportJobRow | null> {
  const [row] = await db
    .select()
    .from(importJob)
    .where(and(eq(importJob.userId, userId), eq(importJob.id, importJobId)))
    .limit(1);
  return row ?? null;
}

export async function markImportJobApplied(
  userId: string,
  importJobId: string,
  document: CvDocument,
): Promise<ImportJobRow | null> {
  const [row] = await db
    .update(importJob)
    .set({
      status: "applied",
      parsedDocument: document as unknown as Record<string, unknown>,
      updatedAt: new Date(),
    })
    .where(and(eq(importJob.userId, userId), eq(importJob.id, importJobId)))
    .returning();
  return row ?? null;
}

export async function listRecentImportJobs(
  userId: string,
  limit = 10,
): Promise<ImportJobRow[]> {
  return db
    .select()
    .from(importJob)
    .where(eq(importJob.userId, userId))
    .orderBy(desc(importJob.createdAt))
    .limit(limit);
}

// ---------------------------------------------------------------------------
// Account export & deletion (Milestone 9)
// ---------------------------------------------------------------------------

export interface AccountProfile {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export async function getAccountProfile(
  userId: string,
): Promise<AccountProfile | null> {
  const [row] = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    emailVerified: row.emailVerified,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export interface AccountDataExport {
  exportVersion: 1;
  exportedAt: string;
  account: AccountProfile;
  masterCv: {
    id: string;
    templateId: string;
    schemaVersion: number;
    revision: number;
    document: Record<string, unknown>;
    styleConfig: Record<string, unknown> | null;
    createdAt: string;
    updatedAt: string;
  } | null;
  cvVersions: Array<{
    id: string;
    title: string;
    templateId: string;
    schemaVersion: number;
    revision: number;
    origin: string;
    policyVersion: string | null;
    targetJobTitle: string | null;
    targetCompany: string | null;
    document: Record<string, unknown>;
    styleConfig: Record<string, unknown> | null;
    validationWarnings: unknown[] | null;
    scoreSnapshot: Record<string, unknown> | null;
    createdAt: string;
    updatedAt: string;
  }>;
  coverLetters: Array<{
    id: string;
    cvVersionId: string | null;
    title: string;
    templateId: string;
    revision: number;
    origin: string;
    content: Record<string, unknown>;
    styleConfig: Record<string, unknown> | null;
    createdAt: string;
    updatedAt: string;
  }>;
  jobs: TrackedJobSummary[];
  importJobs: Array<{
    id: string;
    sourceType: string;
    fileName: string | null;
    status: string;
    parsedDocument: Record<string, unknown> | null;
    warnings: unknown[] | null;
    errorMessage: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
  mcpTokens: McpTokenListItem[];
  mcpAuditLogs: McpAuditListItem[];
}

/**
 * Exports all user-owned domain records in a portable JSON bundle.
 * Deliberately excludes secrets: password hashes, session tokens, OAuth tokens,
 * verification tokens, and MCP token hashes.
 */
export async function exportUserAccountData(
  userId: string,
): Promise<AccountDataExport | null> {
  const profile = await getAccountProfile(userId);
  if (!profile) return null;

  const [
    masterRows,
    versionRows,
    letterRows,
    jobs,
    imports,
    tokens,
    auditLogs,
  ] = await Promise.all([
    db.select().from(masterCv).where(eq(masterCv.userId, userId)).limit(1),
    db
      .select()
      .from(cvVersion)
      .where(eq(cvVersion.userId, userId))
      .orderBy(desc(cvVersion.updatedAt)),
    db
      .select()
      .from(coverLetter)
      .where(eq(coverLetter.userId, userId))
      .orderBy(desc(coverLetter.updatedAt)),
    listJobsWithDetails(userId, { limit: 1000 }),
    db
      .select()
      .from(importJob)
      .where(eq(importJob.userId, userId))
      .orderBy(desc(importJob.createdAt)),
    listMcpTokens(userId),
    listRecentAuditLogs(userId, 500),
  ]);

  const master = masterRows[0] ?? null;

  return {
    exportVersion: 1,
    exportedAt: new Date().toISOString(),
    account: profile,
    masterCv: master
      ? {
          id: master.id,
          templateId: master.templateId,
          schemaVersion: master.schemaVersion,
          revision: master.revision,
          document: master.document,
          styleConfig: master.styleConfig ?? null,
          createdAt: master.createdAt.toISOString(),
          updatedAt: master.updatedAt.toISOString(),
        }
      : null,
    cvVersions: versionRows.map((row) => ({
      id: row.id,
      title: row.title,
      templateId: row.templateId,
      schemaVersion: row.schemaVersion,
      revision: row.revision,
      origin: row.origin,
      policyVersion: row.policyVersion,
      targetJobTitle: row.targetJobTitle,
      targetCompany: row.targetCompany,
      document: row.document,
      styleConfig: row.styleConfig,
      validationWarnings: row.validationWarnings,
      scoreSnapshot: row.scoreSnapshot,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    coverLetters: letterRows.map((row) => ({
      id: row.id,
      cvVersionId: row.cvVersionId,
      title: row.title,
      templateId: row.templateId,
      revision: row.revision,
      origin: row.origin,
      content: row.content,
      styleConfig: row.styleConfig,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    jobs,
    importJobs: imports.map((row) => ({
      id: row.id,
      sourceType: row.sourceType,
      fileName: row.fileName,
      status: row.status,
      parsedDocument: row.parsedDocument,
      warnings: row.warnings,
      errorMessage: row.errorMessage,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    mcpTokens: tokens,
    mcpAuditLogs: auditLogs,
  };
}

export interface DeleteAccountResult {
  deleted: boolean;
  removedCachedPdfs: number;
}

/**
 * Permanently deletes a user account and all cascaded child tables, plus any
 * cached PDF artifacts owned by that user on local disk.
 */
export async function deleteUserAccount(
  userId: string,
): Promise<DeleteAccountResult> {
  const [accountRow, renders] = await Promise.all([
    db
      .select({ id: user.id, email: user.email })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1),
    db
      .select({ cacheKey: pdfRender.cacheKey })
      .from(pdfRender)
      .where(eq(pdfRender.userId, userId)),
  ]);

  const target = accountRow[0];
  if (!target) {
    return { deleted: false, removedCachedPdfs: 0 };
  }

  await db.delete(verification).where(eq(verification.identifier, target.email));
  const deletedRows = await db
    .delete(user)
    .where(eq(user.id, userId))
    .returning({ id: user.id });

  if (deletedRows.length === 0) {
    return { deleted: false, removedCachedPdfs: 0 };
  }

  for (const render of renders) {
    deleteCachedPdfByKey(render.cacheKey);
  }

  return {
    deleted: true,
    removedCachedPdfs: renders.length,
  };
}
