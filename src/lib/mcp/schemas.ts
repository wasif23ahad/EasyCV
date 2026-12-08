/**
 * Zod input schemas for every MCP tool. These are the single source of truth
 * for tool arguments: `tools/list` publishes their JSON Schema form and
 * `tools/call` validates against them before a handler runs.
 *
 * CV documents must always flow through `cvDocumentSchema` from the shared CV
 * domain (see AGENTS.md). Cover-letter and job shapes here are minimal v1
 * forms; milestones 7 and 8 formalize them.
 */

import { z } from "zod";
import { optionalTaskDateSchema } from "@/lib/jobs/date";
import { cvDocumentSchema, cvStyleOverridesSchema } from "@/lib/cv/schema";

const uuidSchema = z.uuid();

export const emptyArgsSchema = z.looseObject({});

export const upsertMasterCvArgsSchema = z.object({
  document: cvDocumentSchema,
  mode: z.enum(["replace", "merge"]).default("replace"),
  expectedRevision: z.number().int().min(0).optional(),
});

export const analyzeJobDescriptionArgsSchema = z.object({
  jobDescription: z.string().min(1).max(50_000),
  maxKeywords: z.number().int().min(1).max(100).optional(),
});

export const scoreCvArgsSchema = z.object({
  document: cvDocumentSchema,
  jobDescription: z.string().max(50_000).optional(),
  templateId: z.string().max(120).optional(),
  targetPages: z.union([z.literal(1), z.literal(2)]).optional(),
});

export const validateCvArgsSchema = z.object({
  document: cvDocumentSchema,
  againstMaster: z.boolean().default(false),
});

export const listCvVersionsArgsSchema = z.looseObject({
  limit: z.number().int().min(1).max(100).optional(),
});

export const getCvVersionArgsSchema = z.object({
  versionId: uuidSchema,
});

export const createCvVersionArgsSchema = z.object({
  title: z.string().min(1).max(120),
  document: cvDocumentSchema,
  templateId: z.string().max(120).optional(),
  styleOverrides: cvStyleOverridesSchema.optional(),
  jobDescription: z.string().max(50_000).optional(),
  targetJobTitle: z.string().max(160).optional(),
  targetCompany: z.string().max(160).optional(),
  /** Idempotency key: retrying with the same value returns the saved version. */
  clientRequestId: z.string().min(8).max(100).optional(),
});

export const updateCvVersionArgsSchema = z.object({
  versionId: uuidSchema,
  title: z.string().min(1).max(120).optional(),
  document: cvDocumentSchema.optional(),
  templateId: z.string().max(120).optional(),
  styleOverrides: cvStyleOverridesSchema.optional(),
  /** Reject the update when the stored revision does not match. */
  expectedRevision: z.number().int().min(1).optional(),
});

export const renderCvPdfArgsSchema = z
  .object({
    versionId: uuidSchema.optional(),
    document: cvDocumentSchema.optional(),
    templateId: z.string().max(120).optional(),
  })
  .refine((args) => Boolean(args.versionId ?? args.document), {
    message: "Provide either versionId or document.",
  });

export const createCoverLetterArgsSchema = z.object({
  title: z.string().min(1).max(120),
  recipientName: z.string().max(160).optional(),
  recipientTitle: z.string().max(160).optional(),
  company: z.string().max(160).optional(),
  companyAddress: z.string().max(240).optional(),
  role: z.string().max(160).optional(),
  subject: z.string().max(240).optional(),
  salutation: z.string().max(160).optional(),
  closing: z.string().max(120).optional(),
  date: z.string().max(40).optional(),
  body: z.string().min(1).max(20_000),
  templateId: z.string().max(120).optional(),
  styleOverrides: cvStyleOverridesSchema.optional(),
  cvVersionId: uuidSchema.optional(),
  clientRequestId: z.string().min(8).max(100).optional(),
});

export const listCoverLettersArgsSchema = z.looseObject({
  limit: z.number().int().min(1).max(100).optional(),
});

export const getCoverLetterArgsSchema = z.object({
  coverLetterId: uuidSchema,
});

export const updateCoverLetterArgsSchema = z.object({
  coverLetterId: uuidSchema,
  title: z.string().min(1).max(120).optional(),
  recipientName: z.string().max(160).optional(),
  recipientTitle: z.string().max(160).optional(),
  company: z.string().max(160).optional(),
  companyAddress: z.string().max(240).optional(),
  role: z.string().max(160).optional(),
  subject: z.string().max(240).optional(),
  salutation: z.string().max(160).optional(),
  closing: z.string().max(120).optional(),
  date: z.string().max(40).optional(),
  body: z.string().min(1).max(20_000).optional(),
  templateId: z.string().max(120).optional(),
  styleOverrides: cvStyleOverridesSchema.optional(),
  cvVersionId: uuidSchema.nullable().optional(),
  expectedRevision: z.number().int().min(1).optional(),
});

export const renderCoverLetterPdfArgsSchema = z.object({
  coverLetterId: uuidSchema,
  templateId: z.string().max(120).optional(),
});

export const JOB_STATUSES = [
  "wishlist",
  "applied",
  "interviewing",
  "offer",
  "rejected",
] as const;

export const upsertJobArgsSchema = z.object({
  jobId: uuidSchema.optional(),
  company: z.string().min(1).max(160),
  role: z.string().min(1).max(160),
  status: z.enum(JOB_STATUSES).optional(),
  location: z.string().max(160).optional(),
  url: z.string().max(2048).optional(),
  salaryRange: z.string().max(160).optional(),
  description: z.string().max(20_000).optional(),
  notes: z.string().max(20_000).optional(),
  cvVersionId: uuidSchema.optional(),
  coverLetterId: uuidSchema.optional(),
});

export const listJobsArgsSchema = z.looseObject({
  status: z.enum(JOB_STATUSES).optional(),
  limit: z.number().int().min(1).max(200).optional(),
});

export const getJobArgsSchema = z.object({
  jobId: uuidSchema,
});

export const upsertJobTaskArgsSchema = z.object({
  jobId: uuidSchema,
  taskId: uuidSchema.optional(),
  title: z.string().trim().min(1).max(200),
  dueAt: optionalTaskDateSchema,
  completed: z.boolean().optional(),
});
