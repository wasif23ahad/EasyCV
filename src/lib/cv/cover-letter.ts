import { z } from "zod";
import { escapeHtml, stripInlineFormatting } from "./render-text";
import {
  TEXT_ALIGNMENTS,
  type CvBasics,
  type CvDocument,
  type CvTextAlign,
} from "./schema";

export const coverLetterContentSchema = z.object({
  senderName: z.string().trim().max(140).default(""),
  senderHeadline: z.string().trim().max(180).optional(),
  senderEmail: z.string().trim().max(254).default(""),
  senderPhone: z.string().trim().max(50).optional(),
  senderLocation: z.string().trim().max(140).optional(),
  date: z.string().trim().max(40).default(""),
  recipientName: z.string().trim().max(160).optional(),
  recipientTitle: z.string().trim().max(160).optional(),
  company: z.string().trim().max(160).optional(),
  companyAddress: z.string().trim().max(240).optional(),
  role: z.string().trim().max(160).optional(),
  subject: z.string().trim().max(240).optional(),
  salutation: z.string().trim().max(160).default("Dear Hiring Manager,"),
  body: z.string().max(20_000).default(""),
  bodyAlign: z.enum(TEXT_ALIGNMENTS).optional(),
  closing: z.string().trim().max(120).default("Sincerely,"),
});

export type CoverLetterContent = z.infer<typeof coverLetterContentSchema>;

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createCoverLetterFromMaster(
  master?: CvDocument | null,
  overrides?: Partial<CoverLetterContent>,
): CoverLetterContent {
  const basics = master?.basics;
  return coverLetterContentSchema.parse({
    senderName: basics?.fullName ?? "",
    senderHeadline: basics?.headline || undefined,
    senderEmail: basics?.email ?? "",
    senderPhone: basics?.phone || undefined,
    senderLocation: basics?.location || undefined,
    date: todayIsoDate(),
    salutation: "Dear Hiring Manager,",
    body: "",
    closing: "Sincerely,",
    ...overrides,
  });
}

function asOptionalString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Safely normalize any stored cover letter JSON payload (including minimal v1
 * MCP records `{ recipientName, company, role, body }`) into a full
 * `CoverLetterContent` object, optionally filling missing sender details from
 * the user's Master CV basics.
 */
export function normalizeCoverLetterContent(
  raw: unknown,
  masterBasics?: CvBasics | null,
): CoverLetterContent {
  const obj =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const recipientName = asOptionalString(obj.recipientName);
  const defaultSalutation = recipientName
    ? `Dear ${recipientName},`
    : "Dear Hiring Manager,";

  const candidate = {
    senderName:
      asOptionalString(obj.senderName) ?? masterBasics?.fullName ?? "",
    senderHeadline:
      asOptionalString(obj.senderHeadline) ??
      (masterBasics?.headline || undefined),
    senderEmail:
      asOptionalString(obj.senderEmail) ?? masterBasics?.email ?? "",
    senderPhone:
      asOptionalString(obj.senderPhone) ?? (masterBasics?.phone || undefined),
    senderLocation:
      asOptionalString(obj.senderLocation) ??
      (masterBasics?.location || undefined),
    date: asOptionalString(obj.date) ?? todayIsoDate(),
    recipientName,
    recipientTitle: asOptionalString(obj.recipientTitle),
    company: asOptionalString(obj.company),
    companyAddress: asOptionalString(obj.companyAddress),
    role: asOptionalString(obj.role),
    subject: asOptionalString(obj.subject),
    salutation: asOptionalString(obj.salutation) ?? defaultSalutation,
    body: typeof obj.body === "string" ? obj.body : "",
    bodyAlign:
      typeof obj.bodyAlign === "string" &&
      (TEXT_ALIGNMENTS as readonly string[]).includes(obj.bodyAlign)
        ? (obj.bodyAlign as CvTextAlign)
        : undefined,
    closing: asOptionalString(obj.closing) ?? "Sincerely,",
  };

  const parsed = coverLetterContentSchema.safeParse(candidate);
  if (parsed.success) {
    return parsed.data;
  }

  return coverLetterContentSchema.parse({
    senderName: masterBasics?.fullName ?? "",
    senderEmail: masterBasics?.email ?? "",
    date: todayIsoDate(),
    body: typeof obj.body === "string" ? obj.body.slice(0, 20_000) : "",
  });
}

export function splitCoverLetterParagraphs(body: string): string[] {
  return body
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((para) => para.trim())
    .filter(Boolean);
}

export function renderCoverLetterToPlainText(
  content: CoverLetterContent,
): string {
  const lines: string[] = [];

  if (content.senderName) lines.push(content.senderName);
  if (content.senderHeadline) lines.push(content.senderHeadline);
  const contact = [
    content.senderEmail,
    content.senderPhone,
    content.senderLocation,
  ].filter(Boolean);
  if (contact.length > 0) lines.push(contact.join(" | "));

  if (lines.length > 0) lines.push("");
  if (content.date) {
    lines.push(content.date);
    lines.push("");
  }

  const recipientLines = [
    content.recipientName,
    content.recipientTitle,
    content.company,
    content.companyAddress,
  ].filter(Boolean) as string[];
  if (recipientLines.length > 0) {
    lines.push(...recipientLines, "");
  }

  const subjectLine =
    content.subject ||
    (content.role ? `Re: Application for ${content.role}` : "");
  if (subjectLine) {
    lines.push(subjectLine, "");
  }

  if (content.salutation) {
    lines.push(content.salutation, "");
  }

  for (const para of splitCoverLetterParagraphs(content.body)) {
    lines.push(stripInlineFormatting(para), "");
  }

  if (content.closing) lines.push(content.closing);
  if (content.senderName) lines.push(content.senderName);

  return lines.join("\n").trim();
}

export function renderCoverLetterToMarkdown(
  content: CoverLetterContent,
): string {
  const lines: string[] = [];

  if (content.senderName) {
    lines.push(`# ${escapeHtml(content.senderName)}`);
  }
  if (content.senderHeadline) {
    lines.push(`*${escapeHtml(content.senderHeadline)}*`);
  }
  const contact = [
    content.senderEmail,
    content.senderPhone,
    content.senderLocation,
  ]
    .filter(Boolean)
    .map((part) => escapeHtml(part!));
  if (contact.length > 0) {
    lines.push(contact.join(" · "));
  }

  if (lines.length > 0) lines.push("");
  if (content.date) {
    lines.push(escapeHtml(content.date), "");
  }

  const recipientLines = [
    content.recipientName,
    content.recipientTitle,
    content.company,
    content.companyAddress,
  ]
    .filter(Boolean)
    .map((part) => escapeHtml(part!));
  if (recipientLines.length > 0) {
    lines.push(recipientLines.join("  \n"), "");
  }

  const subjectLine =
    content.subject ||
    (content.role ? `Re: Application for ${content.role}` : "");
  if (subjectLine) {
    lines.push(`**${escapeHtml(subjectLine)}**`, "");
  }

  if (content.salutation) {
    lines.push(escapeHtml(content.salutation), "");
  }

  for (const para of splitCoverLetterParagraphs(content.body)) {
    lines.push(escapeHtml(para), "");
  }

  if (content.closing) {
    lines.push(escapeHtml(content.closing));
  }
  if (content.senderName) {
    lines.push(`**${escapeHtml(content.senderName)}**`);
  }

  return lines.join("\n").trim();
}
