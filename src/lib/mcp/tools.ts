/**
 * MCP tool registry.
 *
 * Tools are thin: parse/validate, call the shared CV domain or queries, shape
 * the result. Every handler returns both a chat-friendly `text` block and a
 * machine-readable `structured` payload. Tool descriptions carry the guidance
 * the user's AI needs (no AI lives inside EasyCV itself).
 */

import { z } from "zod";
import {
  CV_POLICY_V1,
  getCvPolicy,
  renderPolicyMarkdown,
} from "@/lib/cv/policy";
import { analyzeJobDescription } from "@/lib/cv/keywords";
import { scoreCv } from "@/lib/cv/score";
import { validateCv } from "@/lib/cv/validate";
import { renderCvToMarkdown, renderCvToPlainText } from "@/lib/cv/render-text";
import {
  createCoverLetterFromMaster,
  normalizeCoverLetterContent,
  renderCoverLetterToMarkdown,
  renderCoverLetterToPlainText,
} from "@/lib/cv/cover-letter";
import {
  cvDocumentSchema,
  cvStyleOverridesSchema,
  type CvDocument,
  type CvStyleOverrides,
} from "@/lib/cv/schema";
import { getTemplateOrDefault } from "@/lib/cv/templates";
import {
  renderCoverLetterPdf,
  renderPdf,
  resolveInternalRenderBaseUrl,
} from "@/lib/pdf";
import * as queries from "@/lib/mcp/queries";
import { computeJobTrackerStats, isJobStatus } from "@/lib/jobs/stats";
import {
  analyzeJobDescriptionArgsSchema,
  createCvVersionArgsSchema,
  createCoverLetterArgsSchema,
  emptyArgsSchema,
  getCoverLetterArgsSchema,
  getCvVersionArgsSchema,
  getJobArgsSchema,
  listCoverLettersArgsSchema,
  listCvVersionsArgsSchema,
  listJobsArgsSchema,
  renderCoverLetterPdfArgsSchema,
  renderCvPdfArgsSchema,
  scoreCvArgsSchema,
  updateCoverLetterArgsSchema,
  updateCvVersionArgsSchema,
  upsertJobArgsSchema,
  upsertJobTaskArgsSchema,
  upsertMasterCvArgsSchema,
  validateCvArgsSchema,
} from "@/lib/mcp/schemas";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface McpToolContext {
  userId: string;
  tokenId: string | null;
  tokenName: string;
  scopes: readonly string[];
  appUrl: string;
}

export interface McpToolOutcome {
  text: string;
  structured?: Record<string, unknown>;
  isError?: boolean;
}

export interface McpToolAnnotations {
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
}

export interface McpToolDefinition {
  name: string;
  title: string;
  description: string;
  requiredScopes: readonly string[];
  argsSchema: z.ZodType;
  annotations: McpToolAnnotations;
  handler: (ctx: McpToolContext, args: unknown) => Promise<McpToolOutcome>;
}

function defineTool<S extends z.ZodType>(config: {
  name: string;
  title: string;
  description: string;
  requiredScopes?: readonly string[];
  argsSchema: S;
  annotations?: McpToolAnnotations;
  handler: (ctx: McpToolContext, args: z.output<S>) => Promise<McpToolOutcome>;
}): McpToolDefinition {
  return {
    name: config.name,
    title: config.title,
    description: config.description,
    requiredScopes: config.requiredScopes ?? [],
    argsSchema: config.argsSchema,
    annotations: {
      destructiveHint: false,
      openWorldHint: false,
      ...(config.annotations ?? {}),
    },
    handler: (ctx, args) => config.handler(ctx, args as z.output<S>),
  };
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function parseStoredDocument(raw: unknown, label: string): CvDocument {
  const parsed = cvDocumentSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Stored ${label} is not a valid CvDocument: ${parsed.error.issues.map((i) => i.message).join("; ")}`);
  }
  return parsed.data;
}

function formatZodIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `- ${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n");
}

function validationSummaryText(validation: {
  valid: boolean;
  errors: { code: string; message: string; suggestion: string; path: string }[];
  warnings: { code: string; message: string; suggestion: string; path: string }[];
}): string {
  const parts: string[] = [];
  if (validation.errors.length > 0) {
    parts.push(
      `Blocking errors (${validation.errors.length}):\n${validation.errors
        .map((e) => `- [${e.code}] ${e.path}: ${e.message} → ${e.suggestion}`)
        .join("\n")}`,
    );
  }
  if (validation.warnings.length > 0) {
    parts.push(
      `Warnings (${validation.warnings.length}, saved with the version):\n${validation.warnings
        .map((w) => `- [${w.code}] ${w.path}: ${w.message} → ${w.suggestion}`)
        .join("\n")}`,
    );
  }
  if (parts.length === 0) {
    parts.push("No policy issues found.");
  }
  return parts.join("\n\n");
}

function scoreSnapshot(
  doc: CvDocument,
  options: { jobDescription?: string; templateId?: string; targetPages?: 1 | 2 },
): Record<string, unknown> {
  const result = scoreCv(doc, {
    jobDescription: options.jobDescription,
    templateId: options.templateId,
    targetPages: options.targetPages,
  });
  return {
    deterministic: result,
    jobDescriptionProvided: Boolean(options.jobDescription?.trim()),
    computedAt: new Date().toISOString(),
  };
}

const TAILOR_FLOW_HINT =
  "Recommended flow: get_cv_policy → get_master_cv → analyze_job_description → " +
  "score_cv on your draft → create_cv_version. The saved version appears in the " +
  "user's EasyCV account.";

// ---------------------------------------------------------------------------
// Tool definitions (deterministic order; keep in sync with docs/plan.md)
// ---------------------------------------------------------------------------

export const MCP_TOOLS: readonly McpToolDefinition[] = [
  defineTool({
    name: "get_account",
    title: "Get EasyCV account info",
    description:
      "Returns the account this token belongs to: token name, granted scopes, " +
      "policy version, and simple usage counts. Use it to confirm the connection.",
    argsSchema: emptyArgsSchema,
    annotations: { readOnlyHint: true },
    async handler(ctx) {
      const summary = await queries.getAccountSummary(ctx.userId);
      const name = await queries.getUserName(ctx.userId);
      const structured = {
        accountName: name,
        tokenName: ctx.tokenName,
        scopes: [...ctx.scopes],
        policyVersion: CV_POLICY_V1.version,
        appUrl: ctx.appUrl,
        usage: summary,
      };
      return {
        text: `EasyCV account for ${name ?? "user"}. Policy version ${CV_POLICY_V1.version}. Master CV: ${summary.hasMasterCv ? "present" : "empty"}, versions: ${summary.cvVersionCount}.`,
        structured,
      };
    },
  }),

  defineTool({
    name: "get_cv_policy",
    title: "Get the EasyCV CV-writing policy",
    description:
      "Returns EasyCV's versioned CV-writing policy and scoring rubric as " +
      "markdown. Read this before tailoring or writing any CV.",
    argsSchema: emptyArgsSchema,
    annotations: { readOnlyHint: true },
    async handler(_ctx) {
      const policy = getCvPolicy();
      const markdown = renderPolicyMarkdown(policy);
      return {
        text: markdown,
        structured: { policyVersion: policy.version, policy, markdown },
      };
    },
  }),

  defineTool({
    name: "get_master_cv",
    title: "Read the Master CV",
    description:
      "Returns the user's Master CV: the single source of truth with stable " +
      "entry ids. Tailored versions must only rephrase and reorder this " +
      "content, and must keep sourceEntryId pointing at the entry used.",
    argsSchema: emptyArgsSchema,
    requiredScopes: ["master:read"],
    annotations: { readOnlyHint: true },
    async handler(ctx) {
      const snapshot = await queries.getMasterCvSnapshot(ctx.userId);
      const markdown = renderCvToMarkdown(snapshot.document);
      return {
        text: markdown || "(Master CV is empty)",
        structured: {
          document: snapshot.document,
          templateId: snapshot.templateId,
          styleOverrides: snapshot.styleConfig,
          revision: snapshot.revision,
          updatedAt: iso(snapshot.updatedAt),
          markdown,
        },
      };
    },
  }),

  defineTool({
    name: "upsert_master_cv",
    title: "Create or update the Master CV",
    description:
      "Writes the Master CV. mode=replace swaps the whole document; mode=merge " +
      "keeps existing entries (matching by entry id) and adds new ones. Use " +
      "this to import or extend the user's career facts. Facts must come from " +
      "the user, never invented.",
    argsSchema: upsertMasterCvArgsSchema,
    requiredScopes: ["master:write"],
    annotations: { idempotentHint: true },
    async handler(ctx, args) {
      const saved = await queries.saveMasterCvDocument({
        userId: ctx.userId,
        document: args.document,
        mode: args.mode,
        expectedRevision: args.expectedRevision,
      });
      return {
        text: `Master CV ${saved.created ? "created" : "updated"} (mode: ${args.mode}, revision ${saved.revision}). ${renderCvToMarkdown(saved.document)}`,
        structured: {
          document: saved.document,
          revision: saved.revision,
          created: saved.created,
          updatedAt: iso(saved.updatedAt),
        },
      };
    },
  }),

  defineTool({
    name: "analyze_job_description",
    title: "Analyze a job description",
    description:
      "Rule-based keyword extraction from a job description. Returns required, " +
      "preferred and general keywords with weights, plus any stated minimum " +
      "years of experience. Deterministic — no AI inside EasyCV.",
    argsSchema: analyzeJobDescriptionArgsSchema,
    annotations: { readOnlyHint: true },
    async handler(_ctx, args) {
      const analysis = analyzeJobDescription(args.jobDescription, {
        maxKeywords: args.maxKeywords,
      });
      const byImportance = (importance: string) =>
        analysis.keywords.filter((k) => k.importance === importance).map((k) => k.term);
      const text = [
        `Extracted ${analysis.keywords.length} keywords from the job description.`,
        `Required: ${byImportance("required").join(", ") || "none"}`,
        `Preferred: ${byImportance("preferred").join(", ") || "none"}`,
        `General: ${byImportance("general").join(", ") || "none"}`,
        analysis.minimumYearsExperience
          ? `Stated minimum experience: ${analysis.minimumYearsExperience} years`
          : "No explicit minimum years stated.",
      ].join("\n");
      return { text, structured: { ...analysis } };
    },
  }),

  defineTool({
    name: "score_cv",
    title: "Score a CV deterministically",
    description:
      "Deterministic scoring for a CV document: keyword coverage against an " +
      "optional job description, completeness, length, and ATS compliance " +
      "checks. EasyCV computes the keyword_match and ats_compliance rubric " +
      "dimensions; you (the AI) estimate relevant_experience, impact and " +
      "readability and combine them with the weights from get_cv_policy.",
    argsSchema: scoreCvArgsSchema,
    annotations: { readOnlyHint: true },
    async handler(_ctx, args) {
      const parsed = cvDocumentSchema.safeParse(args.document);
      if (!parsed.success) {
        return {
          text: `The document is not a valid CvDocument:\n${formatZodIssues(parsed.error)}\nFix these and call score_cv again.`,
          isError: true,
        };
      }
      const result = scoreCv(parsed.data, {
        jobDescription: args.jobDescription,
        templateId: args.templateId,
        targetPages: args.targetPages,
      });
      return {
        text: [
          `Deterministic score: ${result.overall}/100 (keyword match ${result.rubricDeterministic.keywordMatch ?? "n/a"}, ATS ${result.rubricDeterministic.atsCompliance}).`,
          `Word count ${result.breakdown.length.wordCount}, estimated pages ${result.breakdown.length.estimatedPages}.`,
          result.breakdown.keywordCoverage.missingRequired.length > 0
            ? `Missing required keywords: ${result.breakdown.keywordCoverage.missingRequired.join(", ")}`
            : "All required keywords covered.",
        ].join("\n"),
        structured: { ...result },
      };
    },
  }),

  defineTool({
    name: "validate_cv",
    title: "Validate a CV against policy",
    description:
      "Runs EasyCV's deterministic policy checks on a CV document: schema, " +
      "provenance against the Master CV (sourceEntryId, immutable facts, " +
      "invented metrics), structure, length, and style rules. Returns blocking " +
      "errors and warnings with fix suggestions.",
    argsSchema: validateCvArgsSchema,
    annotations: { readOnlyHint: true },
    async handler(ctx, args) {
      const parsed = cvDocumentSchema.safeParse(args.document);
      if (!parsed.success) {
        return {
          text: `The document is not a valid CvDocument:\n${formatZodIssues(parsed.error)}`,
          isError: true,
        };
      }
      const master = args.againstMaster
        ? (await queries.getMasterCvSnapshot(ctx.userId)).document
        : undefined;
      const validation = validateCv(parsed.data, { masterCv: master });
      return {
        text: validationSummaryText(validation),
        structured: { ...validation },
      };
    },
  }),

  defineTool({
    name: "list_cv_versions",
    title: "List saved CV versions",
    description: "Lists the account's saved CV versions, newest first.",
    argsSchema: listCvVersionsArgsSchema,
    requiredScopes: ["versions:read"],
    annotations: { readOnlyHint: true },
    async handler(ctx, args) {
      const rows = await queries.listCvVersions(ctx.userId, args.limit ?? 50);
      const versions = rows.map((row) => ({
        id: row.id,
        title: row.title,
        templateId: row.templateId,
        origin: row.origin,
        targetJobTitle: row.targetJobTitle,
        targetCompany: row.targetCompany,
        revision: row.revision,
        createdAt: row.createdAt.toISOString(),
      }));
      return {
        text:
          versions.length === 0
            ? "No CV versions saved yet."
            : versions
                .map(
                  (v) =>
                    `- ${v.title} (${v.origin}, rev ${v.revision}, ${v.createdAt}) id=${v.id}`,
                )
                .join("\n"),
        structured: { versions },
      };
    },
  }),

  defineTool({
    name: "get_cv_version",
    title: "Read a saved CV version",
    description:
      "Returns one saved CV version including its full document and rendered " +
      "markdown.",
    argsSchema: getCvVersionArgsSchema,
    requiredScopes: ["versions:read"],
    annotations: { readOnlyHint: true },
    async handler(ctx, args) {
      const row = await queries.getCvVersionRow(ctx.userId, args.versionId);
      if (!row) {
        return { text: `No CV version with id ${args.versionId}.`, isError: true };
      }
      const document = parseStoredDocument(row.document, `CV version ${row.id}`);
      const markdown = renderCvToMarkdown(document);
      return {
        text: markdown,
        structured: {
          versionId: row.id,
          title: row.title,
          templateId: row.templateId,
          origin: row.origin,
          policyVersion: row.policyVersion,
          revision: row.revision,
          validationWarnings: row.validationWarnings ?? [],
          scoreSnapshot: row.scoreSnapshot,
          document,
          markdown,
          editorUrl: `${ctx.appUrl}/versions/${row.id}`,
        },
      };
    },
  }),

  defineTool({
    name: "create_cv_version",
    title: "Save a tailored CV version",
    description:
      "Creates and saves a tailored CV version in the user's account. " +
      `${TAILOR_FLOW_HINT} Truthfulness rules are enforced: facts must come from ` +
      "the Master CV (keep sourceEntryId), employer names and dates are " +
      "immutable, and invented numbers are rejected or flagged. Blocking " +
      "errors are returned with fix instructions — correct them and call again. " +
      "On success the result contains the full CV text (markdown) to paste into " +
      "the chat, plus editorUrl for the user.",
    argsSchema: createCvVersionArgsSchema,
    requiredScopes: ["versions:write"],
    annotations: { idempotentHint: true },
    async handler(ctx, args) {
      const parsed = cvDocumentSchema.safeParse(args.document);
      if (!parsed.success) {
        return {
          text: `The document does not conform to CvDocument schema v1:\n${formatZodIssues(parsed.error)}\nFix the listed fields and call create_cv_version again.`,
          isError: true,
        };
      }
      const document = parsed.data;

      if (args.clientRequestId) {
        const existing = await queries.findCvVersionByClientRequestId(
          ctx.userId,
          args.clientRequestId,
        );
        if (existing) {
          const existingDoc = parseStoredDocument(existing.document, `CV version ${existing.id}`);
          return {
            text: `A version for clientRequestId ${args.clientRequestId} already exists (id ${existing.id}). Returning it unchanged.\n\n${renderCvToMarkdown(existingDoc)}`,
            structured: {
              versionId: existing.id,
              title: existing.title,
              created: false,
              editorUrl: `${ctx.appUrl}/versions/${existing.id}`,
              markdown: renderCvToMarkdown(existingDoc),
              plainText: renderCvToPlainText(existingDoc),
            },
          };
        }
      }

      const master = await queries.getMasterCvSnapshot(ctx.userId);
      const validation = validateCv(document, { masterCv: master.document });
      if (!validation.valid) {
        return {
          text: `${validationSummaryText(validation)}\n\nFix the blocking errors and call create_cv_version again. Warnings do not block saving.`,
          isError: true,
          structured: { validation, error: "validation_failed", status: 422 },
        };
      }

      const templateId = args.templateId ?? getTemplateOrDefault().id;
      const inserted = await queries.insertCvVersion({
        userId: ctx.userId,
        title: args.title,
        document,
        templateId,
        styleConfig: (args.styleOverrides as Record<string, unknown> | undefined) ?? null,
        origin: "ai",
        policyVersion: validation.policyVersion,
        validationWarnings: validation.warnings,
        scoreSnapshot: scoreSnapshot(document, {
          jobDescription: args.jobDescription,
          templateId,
        }),
        targetJobTitle: args.targetJobTitle ?? null,
        targetCompany: args.targetCompany ?? null,
        clientRequestId: args.clientRequestId ?? null,
        jobDescription: args.jobDescription,
      });

      const savedDocument = parseStoredDocument(inserted.document, `CV version ${inserted.id}`);
      const savedWarnings = inserted.validationWarnings ?? [];
      const markdown = renderCvToMarkdown(savedDocument);
      const plainText = renderCvToPlainText(savedDocument);
      return {
        text: [
          `${inserted.created ? "Saved" : "Returned existing"} tailored CV version "${inserted.title}" (id: ${inserted.id}).`,
          savedWarnings.length > 0
            ? `Saved with ${savedWarnings.length} policy warning(s) — the user can review them in EasyCV.`
            : "No policy warnings.",
          `Open in EasyCV: ${ctx.appUrl}/versions/${inserted.id}`,
          "",
          "The tailored CV text (paste this into the chat):",
          "",
          markdown,
        ].join("\n"),
        structured: {
          versionId: inserted.id,
          title: inserted.title,
          created: inserted.created,
          policyVersion: inserted.policyVersion,
          validation: { errors: [], warnings: savedWarnings },
          score: insertScore(inserted.scoreSnapshot),
          markdown,
          plainText,
          editorUrl: `${ctx.appUrl}/versions/${inserted.id}`,
        },
      };
    },
  }),

  defineTool({
    name: "update_cv_version",
    title: "Update a saved CV version",
    description:
      "Updates an existing CV version's title, document, template or style. " +
      "Policy checks run again: blocking errors refuse the update. Pass " +
      "expectedRevision to reject concurrent edits.",
    argsSchema: updateCvVersionArgsSchema,
    requiredScopes: ["versions:write"],
    annotations: { idempotentHint: true },
    async handler(ctx, args) {
      const row = await queries.getCvVersionRow(ctx.userId, args.versionId);
      if (!row) {
        return { text: `No CV version with id ${args.versionId}.`, isError: true };
      }
      if (args.expectedRevision !== undefined && row.revision !== args.expectedRevision) {
        return {
          text: `Revision mismatch: stored revision is ${row.revision}, you sent ${args.expectedRevision}. Re-read the version and retry with the current revision.`,
          isError: true,
          structured: { error: "revision_conflict", status: 409, currentRevision: row.revision },
        };
      }

      let document: CvDocument | undefined;
      let validation = null;
      if (args.document !== undefined) {
        const parsed = cvDocumentSchema.safeParse(args.document);
        if (!parsed.success) {
          return {
            text: `The document does not conform to CvDocument schema v1:\n${formatZodIssues(parsed.error)}`,
            isError: true,
          };
        }
        document = parsed.data;
        const master = await queries.getMasterCvSnapshot(ctx.userId);
        validation = validateCv(document, { masterCv: master.document });
        if (!validation.valid) {
          return {
            text: `${validationSummaryText(validation)}\n\nFix the blocking errors and call update_cv_version again.`,
            isError: true,
            structured: { validation, error: "validation_failed", status: 422 },
          };
        }
      }

      const updated = await queries.updateCvVersionRow(ctx.userId, args.versionId, {
        ...(args.title !== undefined ? { title: args.title } : {}),
        ...(document !== undefined ? { document } : {}),
        ...(args.templateId !== undefined ? { templateId: args.templateId } : {}),
        ...(args.styleOverrides !== undefined
          ? { styleConfig: args.styleOverrides as Record<string, unknown> }
          : {}),
        ...(validation
          ? { validationWarnings: validation.warnings, scoreSnapshot: scoreSnapshot(document!, { templateId: args.templateId ?? row.templateId }) }
          : {}),
      }, args.expectedRevision ?? row.revision);

      const finalDocument = document ?? parseStoredDocument(updated.document, `CV version ${updated.id}`);
      const markdown = renderCvToMarkdown(finalDocument);
      return {
        text: [
          `Updated CV version "${updated.title}" (revision ${updated.revision}).`,
          validation ? validationSummaryText(validation) : "",
          "",
          markdown,
        ].filter(Boolean).join("\n"),
        structured: {
          versionId: updated.id,
          title: updated.title,
          revision: updated.revision,
          document: finalDocument,
          markdown,
          plainText: renderCvToPlainText(finalDocument),
          editorUrl: `${ctx.appUrl}/versions/${updated.id}`,
        },
      };
    },
  }),

  defineTool({
    name: "render_cv_pdf",
    title: "Render a CV version to PDF",
    description:
      "Renders a CV version (or an inline document) to an ATS-friendly PDF " +
      "with headless Chromium and returns the download URL and page count. " +
      "The user opens the download URL in their signed-in browser.",
    argsSchema: renderCvPdfArgsSchema,
    requiredScopes: ["pdf:read"],
    annotations: { readOnlyHint: true, idempotentHint: true },
    async handler(ctx, args) {
      let document: CvDocument;
      let sourceId: string | undefined;
      let versionTemplateId: string | undefined;
      let styleOverrides: CvStyleOverrides | undefined;
      if (args.versionId) {
        const row = await queries.getCvVersionRow(ctx.userId, args.versionId);
        if (!row) {
          return { text: `No CV version with id ${args.versionId}.`, isError: true };
        }
        document = parseStoredDocument(row.document, `CV version ${row.id}`);
        sourceId = row.id;
        versionTemplateId = row.templateId;
        if (row.styleConfig) {
          const parsedStyle = cvStyleOverridesSchema.safeParse(row.styleConfig);
          if (parsedStyle.success) {
            styleOverrides = parsedStyle.data;
          }
        }
      } else {
        const parsed = cvDocumentSchema.safeParse(args.document);
        if (!parsed.success) {
          return {
            text: `The document is not a valid CvDocument:\n${formatZodIssues(parsed.error)}`,
            isError: true,
          };
        }
        document = parsed.data;
      }

      const result = await renderPdf({
        document,
        templateId: args.templateId ?? versionTemplateId,
        styleOverrides,
        userId: ctx.userId,
        sourceId,
        baseUrl: resolveInternalRenderBaseUrl(ctx.appUrl),
      });
      const downloadUrl = `${ctx.appUrl}/api/pdf/${result.cacheKey}`;
      return {
        text: `PDF rendered: ${result.pageCount} page(s)${result.fromCache ? " (cached)" : ""}.\nDownload: ${downloadUrl}`,
        structured: {
          downloadUrl,
          pageCount: result.pageCount,
          cacheKey: result.cacheKey,
          fromCache: result.fromCache,
        },
      };
    },
  }),

  defineTool({
    name: "create_cover_letter",
    title: "Save a cover letter",
    description:
      "Creates and saves a cover letter prefilled with the user's Master CV " +
      "sender details. Body text should be truthful prose based on the Master " +
      "CV. Optionally link it to a CV version with cvVersionId and choose a " +
      "shared EasyCV templateId. Paste the returned markdown into chat and " +
      "point the user at editorUrl.",
    argsSchema: createCoverLetterArgsSchema,
    requiredScopes: ["cover_letters:write"],
    annotations: { idempotentHint: true },
    async handler(ctx, args) {
      let linkedTemplateId: string | undefined;
      if (args.cvVersionId) {
        const ownedVersion = await queries.getCvVersionRow(ctx.userId, args.cvVersionId);
        if (!ownedVersion) {
          return {
            text: `No CV version with id ${args.cvVersionId} found in this account.`,
            isError: true,
          };
        }
        linkedTemplateId = ownedVersion.templateId;
      }
      const master = await queries.getMasterCvSnapshot(ctx.userId);
      if (args.clientRequestId) {
        const existing = await queries.findCoverLetterByClientRequestId(
          ctx.userId,
          args.clientRequestId,
        );
        if (existing) {
          const normalized = normalizeCoverLetterContent(
            existing.content,
            master.document.basics,
          );
          const markdown = renderCoverLetterToMarkdown(normalized);
          return {
            text: `A cover letter for clientRequestId ${args.clientRequestId} already exists (id ${existing.id}). Returning it unchanged.\n\n${markdown}`,
            structured: {
              coverLetterId: existing.id,
              title: existing.title,
              created: false,
              markdown,
              plainText: renderCoverLetterToPlainText(normalized),
              editorUrl: `${ctx.appUrl}/cover-letters/${existing.id}`,
            },
          };
        }
      }

      const content = createCoverLetterFromMaster(master.document, {
        ...(args.date ? { date: args.date } : {}),
        recipientName: args.recipientName,
        recipientTitle: args.recipientTitle,
        company: args.company,
        companyAddress: args.companyAddress,
        role: args.role,
        subject: args.subject,
        salutation:
          args.salutation ??
          (args.recipientName
            ? `Dear ${args.recipientName},`
            : "Dear Hiring Manager,"),
        closing: args.closing ?? "Sincerely,",
        body: args.body,
      });

      const templateId = getTemplateOrDefault(
        args.templateId ?? linkedTemplateId,
      ).id;

      const row = await queries.insertCoverLetter({
        userId: ctx.userId,
        title: args.title,
        templateId,
        content: content as unknown as Record<string, unknown>,
        styleConfig:
          (args.styleOverrides as Record<string, unknown> | undefined) ?? null,
        cvVersionId: args.cvVersionId ?? null,
        origin: "ai",
        clientRequestId: args.clientRequestId ?? null,
      });

      const savedContent = normalizeCoverLetterContent(row.content);
      const markdown = renderCoverLetterToMarkdown(savedContent);
      const plainText = renderCoverLetterToPlainText(savedContent);
      return {
        text: [
          `Saved cover letter "${row.title}" (id: ${row.id}).`,
          `Open in EasyCV: ${ctx.appUrl}/cover-letters/${row.id}`,
          "",
          markdown,
        ].join("\n"),
        structured: {
          coverLetterId: row.id,
          title: row.title,
          templateId: row.templateId,
          created: row.created,
          cvVersionId: row.cvVersionId,
          markdown,
          plainText,
          editorUrl: `${ctx.appUrl}/cover-letters/${row.id}`,
        },
      };
    },
  }),

  defineTool({
    name: "list_cover_letters",
    title: "List saved cover letters",
    description: "Lists the account's saved cover letters, newest first.",
    argsSchema: listCoverLettersArgsSchema,
    requiredScopes: ["cover_letters:read"],
    annotations: { readOnlyHint: true },
    async handler(ctx, args) {
      const rows = await queries.listCoverLetters(ctx.userId, args.limit ?? 50);
      const coverLetters = rows.map((row) => ({
        id: row.id,
        title: row.title,
        templateId: row.templateId,
        cvVersionId: row.cvVersionId,
        origin: row.origin,
        revision: row.revision,
        updatedAt: row.updatedAt.toISOString(),
        editorUrl: `${ctx.appUrl}/cover-letters/${row.id}`,
      }));
      return {
        text:
          coverLetters.length === 0
            ? "No cover letters saved yet."
            : coverLetters
                .map(
                  (item) =>
                    `- ${item.title} (${item.origin}, rev ${item.revision}) id=${item.id}`,
                )
                .join("\n"),
        structured: { coverLetters },
      };
    },
  }),

  defineTool({
    name: "get_cover_letter",
    title: "Read a saved cover letter",
    description:
      "Returns one saved cover letter including its structured fields, rendered markdown, plain text, and editorUrl.",
    argsSchema: getCoverLetterArgsSchema,
    requiredScopes: ["cover_letters:read"],
    annotations: { readOnlyHint: true },
    async handler(ctx, args) {
      const [row, master] = await Promise.all([
        queries.getCoverLetterRow(ctx.userId, args.coverLetterId),
        queries.getMasterCvSnapshot(ctx.userId),
      ]);
      if (!row) {
        return { text: `No cover letter with id ${args.coverLetterId}.`, isError: true };
      }
      const content = normalizeCoverLetterContent(
        row.content,
        master.document.basics,
      );
      const markdown = renderCoverLetterToMarkdown(content);
      return {
        text: markdown,
        structured: {
          coverLetter: {
            id: row.id,
            title: row.title,
            templateId: row.templateId,
            cvVersionId: row.cvVersionId,
            content,
            revision: row.revision,
          },
          markdown,
          plainText: renderCoverLetterToPlainText(content),
          editorUrl: `${ctx.appUrl}/cover-letters/${row.id}`,
        },
      };
    },
  }),

  defineTool({
    name: "update_cover_letter",
    title: "Update a saved cover letter",
    description:
      "Updates an existing cover letter's title, body, recipient, template, or linked CV version. Pass expectedRevision to guard against concurrent edits.",
    argsSchema: updateCoverLetterArgsSchema,
    requiredScopes: ["cover_letters:write"],
    annotations: { idempotentHint: true },
    async handler(ctx, args) {
      const [row, master] = await Promise.all([
        queries.getCoverLetterRow(ctx.userId, args.coverLetterId),
        queries.getMasterCvSnapshot(ctx.userId),
      ]);
      if (!row) {
        return { text: `No cover letter with id ${args.coverLetterId}.`, isError: true };
      }
      if (args.expectedRevision !== undefined && row.revision !== args.expectedRevision) {
        return {
          text: `Revision mismatch: stored revision is ${row.revision}, you sent ${args.expectedRevision}.`,
          isError: true,
        };
      }
      if (args.cvVersionId) {
        const ownedVersion = await queries.getCvVersionRow(ctx.userId, args.cvVersionId);
        if (!ownedVersion) {
          return {
            text: `No CV version with id ${args.cvVersionId} found in this account.`,
            isError: true,
          };
        }
      }

      const currentContent = normalizeCoverLetterContent(
        row.content,
        master.document.basics,
      );
      const nextContent = {
        ...currentContent,
        ...(args.recipientName !== undefined ? { recipientName: args.recipientName } : {}),
        ...(args.recipientTitle !== undefined ? { recipientTitle: args.recipientTitle } : {}),
        ...(args.company !== undefined ? { company: args.company } : {}),
        ...(args.companyAddress !== undefined ? { companyAddress: args.companyAddress } : {}),
        ...(args.role !== undefined ? { role: args.role } : {}),
        ...(args.subject !== undefined ? { subject: args.subject } : {}),
        ...(args.salutation !== undefined ? { salutation: args.salutation } : {}),
        ...(args.closing !== undefined ? { closing: args.closing } : {}),
        ...(args.date !== undefined ? { date: args.date } : {}),
        ...(args.body !== undefined ? { body: args.body } : {}),
      };

      const updated = await queries.updateCoverLetterRow(
        ctx.userId,
        args.coverLetterId,
        {
          ...(args.title !== undefined ? { title: args.title } : {}),
          ...(args.templateId !== undefined
            ? { templateId: getTemplateOrDefault(args.templateId).id }
            : {}),
          content: nextContent as unknown as Record<string, unknown>,
          ...(args.styleOverrides !== undefined
            ? { styleConfig: args.styleOverrides as Record<string, unknown> }
            : {}),
          ...(args.cvVersionId !== undefined
            ? { cvVersionId: args.cvVersionId }
            : {}),
        },
        args.expectedRevision,
      );

      const markdown = renderCoverLetterToMarkdown(nextContent);
      return {
        text: `Updated cover letter "${updated.title}" (revision ${updated.revision}).\n\n${markdown}`,
        structured: {
          coverLetterId: updated.id,
          title: updated.title,
          revision: updated.revision,
          markdown,
          plainText: renderCoverLetterToPlainText(nextContent),
          editorUrl: `${ctx.appUrl}/cover-letters/${updated.id}`,
        },
      };
    },
  }),

  defineTool({
    name: "render_cover_letter_pdf",
    title: "Render a cover letter to PDF",
    description:
      "Renders a saved cover letter to PDF using its shared EasyCV template and returns the download URL and page count.",
    argsSchema: renderCoverLetterPdfArgsSchema,
    requiredScopes: ["pdf:read"],
    annotations: { readOnlyHint: true, idempotentHint: true },
    async handler(ctx, args) {
      const [row, master] = await Promise.all([
        queries.getCoverLetterRow(ctx.userId, args.coverLetterId),
        queries.getMasterCvSnapshot(ctx.userId),
      ]);
      if (!row) {
        return { text: `No cover letter with id ${args.coverLetterId}.`, isError: true };
      }
      const content = normalizeCoverLetterContent(
        row.content,
        master.document.basics,
      );
      let styleOverrides: CvStyleOverrides | undefined;
      if (row.styleConfig) {
        const parsedStyle = cvStyleOverridesSchema.safeParse(row.styleConfig);
        if (parsedStyle.success) {
          styleOverrides = parsedStyle.data;
        }
      }
      const result = await renderCoverLetterPdf({
        content,
        templateId: args.templateId ?? row.templateId,
        styleOverrides,
        userId: ctx.userId,
        sourceId: row.id,
        baseUrl: resolveInternalRenderBaseUrl(ctx.appUrl),
      });
      const downloadUrl = `${ctx.appUrl}/api/pdf/${result.cacheKey}`;
      return {
        text: `Cover letter PDF rendered: ${result.pageCount} page(s)${result.fromCache ? " (cached)" : ""}.\nDownload: ${downloadUrl}`,
        structured: {
          downloadUrl,
          pageCount: result.pageCount,
          cacheKey: result.cacheKey,
          fromCache: result.fromCache,
        },
      };
    },
  }),

  defineTool({
    name: "upsert_job",
    title: "Create or update a tracked job application",
    description:
      "Creates a job application entry (no jobId) or updates one (with " +
      "jobId). Status is one of: wishlist, applied, interviewing, offer, " +
      "rejected. Optionally link the CV version and/or cover letter used.",
    argsSchema: upsertJobArgsSchema,
    requiredScopes: ["jobs:write"],
    annotations: { idempotentHint: true },
    async handler(ctx, args) {
      if (args.cvVersionId) {
        const ownedVersion = await queries.getCvVersionRow(ctx.userId, args.cvVersionId);
        if (!ownedVersion) {
          return {
            text: `No CV version with id ${args.cvVersionId} found in this account.`,
            isError: true,
          };
        }
      }
      if (args.coverLetterId) {
        const ownedLetter = await queries.getCoverLetterRow(ctx.userId, args.coverLetterId);
        if (!ownedLetter) {
          return {
            text: `No cover letter with id ${args.coverLetterId} found in this account.`,
            isError: true,
          };
        }
      }

      let jobId: string;
      let created: boolean;
      let status = args.status ?? "wishlist";
      if (args.jobId) {
        const existing = await queries.getJobRow(ctx.userId, args.jobId);
        if (!existing) {
          return { text: `No job with id ${args.jobId}.`, isError: true };
        }
        status = args.status ?? (isJobStatus(existing.status) ? existing.status : "wishlist");
        const updated = await queries.updateJobRow(ctx.userId, args.jobId, {
          company: args.company,
          role: args.role,
          ...(args.status !== undefined ? { status: args.status } : {}),
          ...(args.location !== undefined ? { location: args.location } : {}),
          ...(args.url !== undefined ? { url: args.url } : {}),
          ...(args.salaryRange !== undefined ? { salaryRange: args.salaryRange } : {}),
          ...(args.description !== undefined ? { description: args.description } : {}),
          ...(args.notes !== undefined ? { notes: args.notes } : {}),
        });
        jobId = updated.id;
        status = isJobStatus(updated.status) ? updated.status : status;
        created = false;
      } else {
        const inserted = await queries.insertJobRow({
          userId: ctx.userId,
          company: args.company,
          role: args.role,
          status,
          location: args.location ?? null,
          url: args.url ?? null,
          salaryRange: args.salaryRange ?? null,
          description: args.description ?? null,
          notes: args.notes ?? null,
          appliedAt: status === "wishlist" ? null : new Date(),
        });
        jobId = inserted.id;
        created = true;
      }

      if (args.cvVersionId || args.coverLetterId) {
        await queries.linkJobDocument({
          jobId,
          cvVersionId: args.cvVersionId ?? null,
          coverLetterId: args.coverLetterId ?? null,
        });
      }

      return {
        text: `${created ? "Created" : "Updated"} job "${args.role} at ${args.company}" (status: ${status}, id: ${jobId}).\nOpen in EasyCV: ${ctx.appUrl}/jobs?selected=${jobId}`,
        structured: {
          jobId,
          created,
          status,
          cvVersionId: args.cvVersionId ?? null,
          coverLetterId: args.coverLetterId ?? null,
          jobUrl: `${ctx.appUrl}/jobs?selected=${jobId}`,
        },
      };
    },
  }),

  defineTool({
    name: "list_jobs",
    title: "List tracked job applications",
    description:
      "Lists the account's tracked job applications with linked documents, open task counts, and application stats, optionally filtered by status.",
    argsSchema: listJobsArgsSchema,
    requiredScopes: ["jobs:read"],
    annotations: { readOnlyHint: true },
    async handler(ctx, args) {
      const detailed = await queries.listJobsWithDetails(ctx.userId, {
        status: args.status,
        limit: args.limit ?? 100,
      });
      const stats = computeJobTrackerStats(detailed);
      const jobs = detailed.map((row) => ({
        id: row.id,
        company: row.company,
        role: row.role,
        status: row.status,
        location: row.location,
        url: row.url,
        appliedAt: row.appliedAt,
        updatedAt: row.updatedAt,
        linkedDocuments: row.linkedDocuments,
        openTaskCount: row.tasks.filter((t) => !t.completed).length,
      }));
      return {
        text:
          jobs.length === 0
            ? "No tracked jobs."
            : jobs
                .map(
                  (j) =>
                    `- [${j.status}] ${j.role} @ ${j.company} (docs: ${j.linkedDocuments.length}, open tasks: ${j.openTaskCount}) id=${j.id}`,
                )
                .join("\n"),
        structured: { jobs, stats },
      };
    },
  }),

  defineTool({
    name: "get_job",
    title: "Read one tracked job application",
    description:
      "Returns a tracked job application with its full description, notes, linked CV versions and cover letters, and tasks.",
    argsSchema: getJobArgsSchema,
    requiredScopes: ["jobs:read"],
    annotations: { readOnlyHint: true },
    async handler(ctx, args) {
      const detailed = await queries.getJobWithDetails(ctx.userId, args.jobId);
      if (!detailed) {
        return { text: `No job with id ${args.jobId}.`, isError: true };
      }
      return {
        text: `[${detailed.status}] ${detailed.role} @ ${detailed.company} (docs: ${detailed.linkedDocuments.length}, tasks: ${detailed.tasks.length})\nOpen in EasyCV: ${ctx.appUrl}/jobs?selected=${detailed.id}`,
        structured: {
          job: detailed,
          jobUrl: `${ctx.appUrl}/jobs?selected=${detailed.id}`,
        },
      };
    },
  }),

  defineTool({
    name: "upsert_job_task",
    title: "Create or update a task on a tracked job",
    description:
      "Adds a follow-up task to a tracked job (omit taskId) or updates/completes an existing task (provide taskId).",
    argsSchema: upsertJobTaskArgsSchema,
    requiredScopes: ["jobs:write"],
    annotations: { idempotentHint: true },
    async handler(ctx, args) {
      const ownedJob = await queries.getJobRow(ctx.userId, args.jobId);
      if (!ownedJob) {
        return { text: `No job with id ${args.jobId}.`, isError: true };
      }

      const parsedDue =
        args.dueAt ? new Date(args.dueAt) : null;

      if (args.taskId) {
        const updated = await queries.updateJobTask(
          ctx.userId,
          args.jobId,
          args.taskId,
          {
            title: args.title,
            ...(args.dueAt !== undefined ? { dueAt: parsedDue } : {}),
            ...(args.completed !== undefined ? { completed: args.completed } : {}),
          },
        );
        if (!updated) {
          return { text: `No task with id ${args.taskId} on job ${args.jobId}.`, isError: true };
        }
        return {
          text: `Updated task "${updated.title}" (completed: ${updated.completed}) on ${ownedJob.role} @ ${ownedJob.company}.`,
          structured: {
            task: {
              id: updated.id,
              jobId: updated.jobId,
              title: updated.title,
              completed: updated.completed,
              dueAt: iso(updated.dueAt),
            },
            created: false,
          },
        };
      }

      const created = await queries.insertJobTask({
        userId: ctx.userId,
        jobId: args.jobId,
        title: args.title,
        dueAt: parsedDue,
      });
      return {
        text: `Added task "${created.title}" to ${ownedJob.role} @ ${ownedJob.company}.`,
        structured: {
          task: {
            id: created.id,
            jobId: created.jobId,
            title: created.title,
            completed: created.completed,
            dueAt: iso(created.dueAt),
          },
          created: true,
        },
      };
    },
  }),
];

function insertScore(snapshot: unknown): Record<string, unknown> | null {
  if (snapshot && typeof snapshot === "object" && "deterministic" in snapshot) {
    const snap = snapshot as { deterministic?: Record<string, unknown> };
    return snap.deterministic ?? null;
  }
  return null;
}

export function getToolByName(name: string): McpToolDefinition | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/**
 * The tools a token may see, in deterministic registry order. Every valid
 * token sees tools whose requiredScopes it holds (empty = any valid token).
 */
export function listToolsForScopes(scopes: readonly string[]): McpToolDefinition[] {
  return MCP_TOOLS.filter((tool) => {
    if (tool.requiredScopes.length === 0) return true;
    const held = new Set(scopes);
    return tool.requiredScopes.every((scope) => held.has(scope));
  });
}
