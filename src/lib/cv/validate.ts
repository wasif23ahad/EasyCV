import { CV_POLICY_V1, type CvPolicyDocument } from "./policy";
import { countWords, stripInlineFormatting } from "./render-text";
import {
  cvDocumentSchema,
  type CvDocument,
  type CvEntry,
  type CvSection,
  type CvSectionType,
} from "./schema";

export type ValidationSeverity = "error" | "warning";

export type ValidationIssueCode =
  | "INVALID_SCHEMA"
  | "DUPLICATE_ID"
  | "MISSING_SOURCE_ENTRY"
  | "SOURCE_SECTION_MISMATCH"
  | "IMMUTABLE_FACT_CHANGED"
  | "UNSOURCED_ENTRY"
  | "UNVERIFIED_METRIC"
  | "INCOMPLETE_BASICS"
  | "MISSING_REQUIRED_SECTION"
  | "LENGTH_OVER_LIMIT"
  | "BULLET_LENGTH_OUT_OF_RANGE"
  | "TOO_MANY_BULLETS"
  | "BANNED_PHRASE"
  | "WEAK_LEAD_PHRASE"
  | "FIRST_PERSON_PRONOUN"
  | "RAW_HTML_DETECTED";

export interface CvValidationIssue {
  code: ValidationIssueCode;
  severity: ValidationSeverity;
  path: string;
  message: string;
  suggestion: string;
  entryId?: string;
}

export interface CvValidationResult {
  valid: boolean;
  policyVersion: string;
  errors: CvValidationIssue[];
  warnings: CvValidationIssue[];
  issues: CvValidationIssue[];
}

export interface ValidateCvOptions {
  masterCv?: CvDocument;
  targetPages?: 1 | 2;
  policy?: CvPolicyDocument;
}

interface IndexedMasterEntry {
  sectionType: CvSectionType;
  entry: CvEntry;
  fullText: string;
}

function normalizeFact(value?: string | null): string {
  return (value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

function normalizeEndDate(endDate?: string, isCurrent?: boolean): string {
  if (isCurrent) return "present";
  const norm = normalizeFact(endDate);
  if (norm === "current" || norm === "now" || norm === "ongoing") {
    return "present";
  }
  return norm;
}

function collectEntryAllText(sectionType: CvSectionType, entry: CvEntry): string {
  const parts: string[] = [];
  switch (sectionType) {
    case "summary": {
      const e = entry as Extract<CvSection, { type: "summary" }>["entries"][number];
      parts.push(stripInlineFormatting(e.content));
      break;
    }
    case "experience": {
      const e = entry as Extract<CvSection, { type: "experience" }>["entries"][number];
      parts.push(
        e.company,
        e.role,
        e.location ?? "",
        e.startDate,
        e.endDate ?? "",
        e.summary ? stripInlineFormatting(e.summary) : "",
        ...e.bullets.map(stripInlineFormatting),
      );
      break;
    }
    case "education": {
      const e = entry as Extract<CvSection, { type: "education" }>["entries"][number];
      parts.push(
        e.institution,
        e.degree,
        e.field ?? "",
        e.gpa ?? "",
        e.honors ?? "",
        e.startDate ?? "",
        e.endDate ?? "",
        ...e.bullets.map(stripInlineFormatting),
      );
      break;
    }
    case "skills": {
      const e = entry as Extract<CvSection, { type: "skills" }>["entries"][number];
      parts.push(e.category, e.proficiency ?? "", ...e.skills);
      break;
    }
    case "projects": {
      const e = entry as Extract<CvSection, { type: "projects" }>["entries"][number];
      parts.push(
        e.name,
        e.role ?? "",
        e.startDate ?? "",
        e.endDate ?? "",
        ...(e.technologies ?? []),
        e.summary ? stripInlineFormatting(e.summary) : "",
        ...e.bullets.map(stripInlineFormatting),
      );
      break;
    }
    case "certifications": {
      const e = entry as Extract<CvSection, { type: "certifications" }>["entries"][number];
      parts.push(e.name, e.issuer, e.issueDate ?? "", e.expiryDate ?? "");
      break;
    }
    case "publications": {
      const e = entry as Extract<CvSection, { type: "publications" }>["entries"][number];
      parts.push(
        e.title,
        e.publisher,
        e.date ?? "",
        ...(e.authors ?? []),
        e.summary ? stripInlineFormatting(e.summary) : "",
      );
      break;
    }
    case "languages": {
      const e = entry as Extract<CvSection, { type: "languages" }>["entries"][number];
      parts.push(e.language, e.proficiency, e.certification ?? "");
      break;
    }
    case "awards": {
      const e = entry as Extract<CvSection, { type: "awards" }>["entries"][number];
      parts.push(
        e.title,
        e.issuer,
        e.date ?? "",
        e.summary ? stripInlineFormatting(e.summary) : "",
      );
      break;
    }
    case "volunteering": {
      const e = entry as Extract<CvSection, { type: "volunteering" }>["entries"][number];
      parts.push(
        e.organization,
        e.role,
        e.location ?? "",
        e.startDate ?? "",
        e.endDate ?? "",
        ...e.bullets.map(stripInlineFormatting),
      );
      break;
    }
    case "custom": {
      const e = entry as Extract<CvSection, { type: "custom" }>["entries"][number];
      parts.push(
        e.title,
        e.subtitle ?? "",
        e.date ?? "",
        e.location ?? "",
        ...e.bullets.map(stripInlineFormatting),
      );
      break;
    }
  }
  return parts.filter(Boolean).join(" ");
}

function indexMasterCv(masterCv: CvDocument): {
  byId: Map<string, IndexedMasterEntry>;
  fullCorpus: string;
} {
  const byId = new Map<string, IndexedMasterEntry>();
  const allTexts: string[] = [
    masterCv.basics.fullName,
    masterCv.basics.headline ?? "",
  ];

  for (const section of masterCv.sections) {
    for (const entry of section.entries) {
      const fullText = collectEntryAllText(section.type, entry);
      allTexts.push(fullText);
      byId.set(entry.id, {
        sectionType: section.type,
        entry,
        fullText,
      });
    }
  }

  return {
    byId,
    fullCorpus: allTexts.filter(Boolean).join(" "),
  };
}

interface ExtractedMetric {
  raw: string;
  canonical: string;
  isPercentage: boolean;
}

const METRIC_TOKEN_RE =
  /(?:[$€£]\s*)?\d{1,3}(?:,\d{3})+(?:\.\d+)?(?:\s*[%xX]|[kKmMbB]\b)?|(?:[$€£]\s*)?\d+(?:\.\d+)?(?:\s*[%xX]|[kKmMbB]\b)?/g;

export function extractMetricsFromText(text: string): ExtractedMetric[] {
  const cleaned = stripInlineFormatting(text);
  const results: ExtractedMetric[] = [];

  for (const match of cleaned.matchAll(METRIC_TOKEN_RE)) {
    const raw = match[0]?.trim();
    if (!raw) continue;

    // Normalize commas and whitespace for deterministic comparison (e.g. "1,200" === "1200")
    const canonical = raw.replace(/,/g, "").replace(/\s+/g, "").toLowerCase();
    const isPercentage = canonical.endsWith("%");
    results.push({ raw, canonical, isPercentage });
  }

  return results;
}

function metricAppearsInSource(
  metric: ExtractedMetric,
  sourceMetrics: readonly ExtractedMetric[],
  sourceLowerText: string,
): boolean {
  if (metric.isPercentage) {
    const bareNumber = metric.canonical.slice(0, -1);
    return (
      sourceMetrics.some((sm) => sm.canonical === metric.canonical) ||
      sourceLowerText.includes(`${bareNumber} percent`) ||
      sourceLowerText.includes(`${bareNumber} per cent`)
    );
  }

  return sourceMetrics.some((sm) => {
    if (sm.canonical === metric.canonical) return true;
    // Strip currency prefix if the number + suffix matches
    const stripCurrency = (v: string) => v.replace(/^[$€£]/, "");
    return stripCurrency(sm.canonical) === stripCurrency(metric.canonical);
  });
}

function checkImmutableFacts(
  sectionType: CvSectionType,
  tailored: CvEntry,
  source: CvEntry,
  entryPath: string,
  issues: CvValidationIssue[],
): void {
  const pushMismatch = (field: string, expected: string, received: string) => {
    issues.push({
      code: "IMMUTABLE_FACT_CHANGED",
      severity: "error",
      path: `${entryPath}.${field}`,
      entryId: tailored.id,
      message: `Changed immutable field "${field}" on sourced entry "${tailored.id}" (expected "${expected}", got "${received}").`,
      suggestion: `Restore "${field}" to match Master CV entry "${tailored.sourceEntryId}" ("${expected}").`,
    });
  };

  switch (sectionType) {
    case "experience": {
      const t = tailored as Extract<CvSection, { type: "experience" }>["entries"][number];
      const s = source as Extract<CvSection, { type: "experience" }>["entries"][number];
      if (normalizeFact(t.company) !== normalizeFact(s.company)) {
        pushMismatch("company", s.company, t.company);
      }
      if (normalizeFact(t.role) !== normalizeFact(s.role)) {
        pushMismatch("role", s.role, t.role);
      }
      if (normalizeFact(t.startDate) !== normalizeFact(s.startDate)) {
        pushMismatch("startDate", s.startDate, t.startDate);
      }
      if (
        normalizeEndDate(t.endDate, t.isCurrent) !==
        normalizeEndDate(s.endDate, s.isCurrent)
      ) {
        pushMismatch(
          "endDate",
          s.isCurrent ? "Present" : (s.endDate ?? ""),
          t.isCurrent ? "Present" : (t.endDate ?? ""),
        );
      }
      break;
    }
    case "education": {
      const t = tailored as Extract<CvSection, { type: "education" }>["entries"][number];
      const s = source as Extract<CvSection, { type: "education" }>["entries"][number];
      if (normalizeFact(t.institution) !== normalizeFact(s.institution)) {
        pushMismatch("institution", s.institution, t.institution);
      }
      if (normalizeFact(t.degree) !== normalizeFact(s.degree)) {
        pushMismatch("degree", s.degree, t.degree);
      }
      if (normalizeFact(t.startDate) !== normalizeFact(s.startDate)) {
        pushMismatch("startDate", s.startDate ?? "", t.startDate ?? "");
      }
      if (normalizeFact(t.endDate) !== normalizeFact(s.endDate)) {
        pushMismatch("endDate", s.endDate ?? "", t.endDate ?? "");
      }
      break;
    }
    case "certifications": {
      const t = tailored as Extract<CvSection, { type: "certifications" }>["entries"][number];
      const s = source as Extract<CvSection, { type: "certifications" }>["entries"][number];
      if (normalizeFact(t.name) !== normalizeFact(s.name)) {
        pushMismatch("name", s.name, t.name);
      }
      if (normalizeFact(t.issuer) !== normalizeFact(s.issuer)) {
        pushMismatch("issuer", s.issuer, t.issuer);
      }
      if (normalizeFact(t.issueDate) !== normalizeFact(s.issueDate)) {
        pushMismatch("issueDate", s.issueDate ?? "", t.issueDate ?? "");
      }
      break;
    }
    case "publications": {
      const t = tailored as Extract<CvSection, { type: "publications" }>["entries"][number];
      const s = source as Extract<CvSection, { type: "publications" }>["entries"][number];
      if (normalizeFact(t.title) !== normalizeFact(s.title)) {
        pushMismatch("title", s.title, t.title);
      }
      if (normalizeFact(t.publisher) !== normalizeFact(s.publisher)) {
        pushMismatch("publisher", s.publisher, t.publisher);
      }
      if (normalizeFact(t.date) !== normalizeFact(s.date)) {
        pushMismatch("date", s.date ?? "", t.date ?? "");
      }
      break;
    }
    case "awards": {
      const t = tailored as Extract<CvSection, { type: "awards" }>["entries"][number];
      const s = source as Extract<CvSection, { type: "awards" }>["entries"][number];
      if (normalizeFact(t.title) !== normalizeFact(s.title)) {
        pushMismatch("title", s.title, t.title);
      }
      if (normalizeFact(t.issuer) !== normalizeFact(s.issuer)) {
        pushMismatch("issuer", s.issuer, t.issuer);
      }
      if (normalizeFact(t.date) !== normalizeFact(s.date)) {
        pushMismatch("date", s.date ?? "", t.date ?? "");
      }
      break;
    }
    case "volunteering": {
      const t = tailored as Extract<CvSection, { type: "volunteering" }>["entries"][number];
      const s = source as Extract<CvSection, { type: "volunteering" }>["entries"][number];
      if (normalizeFact(t.organization) !== normalizeFact(s.organization)) {
        pushMismatch("organization", s.organization, t.organization);
      }
      if (normalizeFact(t.role) !== normalizeFact(s.role)) {
        pushMismatch("role", s.role, t.role);
      }
      if (normalizeFact(t.startDate) !== normalizeFact(s.startDate)) {
        pushMismatch("startDate", s.startDate ?? "", t.startDate ?? "");
      }
      if (
        normalizeEndDate(t.endDate, t.isCurrent) !==
        normalizeEndDate(s.endDate, s.isCurrent)
      ) {
        pushMismatch(
          "endDate",
          s.isCurrent ? "Present" : (s.endDate ?? ""),
          t.isCurrent ? "Present" : (t.endDate ?? ""),
        );
      }
      break;
    }
    default:
      break;
  }
}

const OTHER_PRONOUN_RE = /\b(me|my|mine|myself|we|our|ours|ourselves|i'm|i've|i'd|i'll)\b/i;
const STANDALONE_I_RE = /(?:^|[^A-Za-z0-9_])I(?=$|[^A-Za-z0-9_'])/g;
const ROMAN_NUMERAL_TITLE_PREFIX_RE =
  /\b(?:engineer|developer|scientist|analyst|manager|designer|specialist|architect|consultant|associate|director|officer|level|tier|grade|step|phase|part|volume|vol|series|class|type)\s+$/i;

export function findFirstPersonPronoun(text: string): string | null {
  const cleaned = stripInlineFormatting(text);
  const otherMatch = cleaned.match(OTHER_PRONOUN_RE);
  if (otherMatch?.[1]) {
    return otherMatch[1];
  }

  for (const match of cleaned.matchAll(STANDALONE_I_RE)) {
    const idx = match.index ?? 0;
    const iOffset = match[0].lastIndexOf("I");
    const absPos = idx + iOffset;
    const prefix = cleaned.slice(Math.max(0, absPos - 30), absPos);
    if (!ROMAN_NUMERAL_TITLE_PREFIX_RE.test(prefix)) {
      return "I";
    }
  }

  return null;
}

const RAW_HTML_TAG_RE =
  /<\/?(?:script|style|iframe|div|span|p|br|hr|table|tr|td|th|ul|ol|li|strong|em|b|i|u|a|img|h[1-6])\b[^>]*>/i;

function checkProsePolicies(
  text: string,
  path: string,
  entryId: string,
  isBullet: boolean,
  policy: CvPolicyDocument,
  issues: CvValidationIssue[],
): void {
  const trimmed = text.trim();
  if (!trimmed) return;

  if (RAW_HTML_TAG_RE.test(trimmed)) {
    issues.push({
      code: "RAW_HTML_DETECTED",
      severity: "warning",
      path,
      entryId,
      message: "Raw HTML tags detected in CV prose.",
      suggestion:
        "Remove HTML tags and use plain text or light Markdown (**bold**, *italic*, [label](url)).",
    });
  }

  const cleanedLower = stripInlineFormatting(trimmed).toLowerCase();

  for (const phrase of policy.constraints.bannedPhrases) {
    if (cleanedLower.includes(phrase.toLowerCase())) {
      issues.push({
        code: "BANNED_PHRASE",
        severity: "warning",
        path,
        entryId,
        message: `Contains cliché phrase "${phrase}".`,
        suggestion: `Replace "${phrase}" with concrete actions and verifiable outcomes.`,
      });
    }
  }

  if (isBullet) {
    for (const weakLead of policy.constraints.weakLeadPhrases) {
      if (cleanedLower.startsWith(weakLead.toLowerCase())) {
        issues.push({
          code: "WEAK_LEAD_PHRASE",
          severity: "warning",
          path,
          entryId,
          message: `Bullet starts with passive lead "${weakLead}".`,
          suggestion:
            "Start the bullet with a strong action verb (for example Built, Led, Reduced, Automated).",
        });
      }
    }

    const words = countWords(trimmed);
    if (
      words < policy.constraints.minBulletWords ||
      words > policy.constraints.maxBulletWords
    ) {
      issues.push({
        code: "BULLET_LENGTH_OUT_OF_RANGE",
        severity: "warning",
        path,
        entryId,
        message: `Bullet is ${words} words (recommended ${policy.constraints.minBulletWords}–${policy.constraints.maxBulletWords} words).`,
        suggestion:
          words > policy.constraints.maxBulletWords
            ? "Tighten the bullet to a single crisp action and outcome."
            : "Expand the bullet with concrete scope, method, or outcome.",
      });
    }
  }

  if (policy.constraints.forbidFirstPersonPronouns) {
    const pronoun = findFirstPersonPronoun(trimmed);
    if (pronoun) {
      issues.push({
        code: "FIRST_PERSON_PRONOUN",
        severity: "warning",
        path,
        entryId,
        message: `Contains first-person pronoun "${pronoun}".`,
        suggestion:
          "Rewrite using implied first-person resume style starting directly with an action verb.",
      });
    }
  }
}

export function validateCv(
  input: unknown,
  options?: ValidateCvOptions,
): CvValidationResult {
  const policy = options?.policy ?? CV_POLICY_V1;
  const parsed = cvDocumentSchema.safeParse(input);

  if (!parsed.success) {
    const schemaErrors: CvValidationIssue[] = parsed.error.issues.map((iss) => ({
      code: "INVALID_SCHEMA",
      severity: "error",
      path: iss.path.join(".") || "document",
      message: iss.message,
      suggestion: "Fix the field value so it conforms to CvDocument schema v1.",
    }));

    return {
      valid: false,
      policyVersion: policy.version,
      errors: schemaErrors,
      warnings: [],
      issues: schemaErrors,
    };
  }

  const doc = parsed.data;
  const issues: CvValidationIssue[] = [];

  // 1. Unique section & entry IDs
  const seenSectionIds = new Set<string>();
  const seenEntryIds = new Set<string>();

  doc.sections.forEach((section, sIdx) => {
    if (seenSectionIds.has(section.id)) {
      issues.push({
        code: "DUPLICATE_ID",
        severity: "error",
        path: `sections[${sIdx}].id`,
        message: `Duplicate section ID "${section.id}".`,
        suggestion: "Assign a unique id to every section.",
      });
    }
    seenSectionIds.add(section.id);

    section.entries.forEach((entry, eIdx) => {
      if (seenEntryIds.has(entry.id)) {
        issues.push({
          code: "DUPLICATE_ID",
          severity: "error",
          path: `sections[${sIdx}].entries[${eIdx}].id`,
          entryId: entry.id,
          message: `Duplicate entry ID "${entry.id}".`,
          suggestion: "Assign a unique id to every entry across the CV.",
        });
      }
      seenEntryIds.add(entry.id);
    });
  });

  // 2. Contact basics & required sections
  if (!doc.basics.fullName.trim()) {
    issues.push({
      code: "INCOMPLETE_BASICS",
      severity: "warning",
      path: "basics.fullName",
      message: "Candidate full name is empty.",
      suggestion: "Populate basics.fullName.",
    });
  }
  if (!doc.basics.email.trim()) {
    issues.push({
      code: "INCOMPLETE_BASICS",
      severity: "warning",
      path: "basics.email",
      message: "Candidate email address is empty.",
      suggestion: "Populate basics.email so recruiters and ATS parsers can identify contact info.",
    });
  }

  const visibleSections = doc.sections.filter((s) => s.visible !== false);
  const nonEmptyTypes = new Set<CvSectionType>(
    visibleSections
      .filter((s) => s.entries.some((e) => !e.hidden))
      .map((s) => s.type),
  );

  if (!nonEmptyTypes.has("experience") && !nonEmptyTypes.has("projects")) {
    issues.push({
      code: "MISSING_REQUIRED_SECTION",
      severity: "warning",
      path: "sections",
      message: "CV has no visible experience or projects section with entries.",
      suggestion: "Include at least one experience or projects section.",
    });
  }
  if (!nonEmptyTypes.has("education")) {
    issues.push({
      code: "MISSING_REQUIRED_SECTION",
      severity: "warning",
      path: "sections",
      message: "CV has no visible education section with entries.",
      suggestion: "Include an education section from the Master CV.",
    });
  }
  if (!nonEmptyTypes.has("skills")) {
    issues.push({
      code: "MISSING_REQUIRED_SECTION",
      severity: "warning",
      path: "sections",
      message: "CV has no visible skills section with entries.",
      suggestion: "Include a categorized skills section.",
    });
  }

  // 3. Provenance, immutable facts, metrics & prose quality
  const masterIndex = options?.masterCv ? indexMasterCv(options.masterCv) : null;
  let totalWords =
    countWords(doc.basics.fullName) + countWords(doc.basics.headline ?? "");

  doc.sections.forEach((section, sIdx) => {
    if (section.visible === false) return;

    section.entries.forEach((entry, eIdx) => {
      if (entry.hidden) return;

      const entryPath = `sections[${sIdx}].entries[${eIdx}]`;
      totalWords += countWords(collectEntryAllText(section.type, entry));

      let metricReferenceText: string | null = null;

      if (masterIndex) {
        if (entry.sourceEntryId) {
          const sourceRecord = masterIndex.byId.get(entry.sourceEntryId);
          if (!sourceRecord) {
            issues.push({
              code: "MISSING_SOURCE_ENTRY",
              severity: "error",
              path: `${entryPath}.sourceEntryId`,
              entryId: entry.id,
              message: `sourceEntryId "${entry.sourceEntryId}" does not exist in the Master CV.`,
              suggestion:
                "Set sourceEntryId to the exact entry.id from get_master_cv, or remove fabricated entries.",
            });
          } else if (sourceRecord.sectionType !== section.type) {
            issues.push({
              code: "SOURCE_SECTION_MISMATCH",
              severity: "error",
              path: `${entryPath}.sourceEntryId`,
              entryId: entry.id,
              message: `Entry "${entry.id}" is in "${section.type}" but sourceEntryId "${entry.sourceEntryId}" belongs to "${sourceRecord.sectionType}".`,
              suggestion: `Keep the entry in a "${sourceRecord.sectionType}" section or link to a matching Master CV entry.`,
            });
          } else {
            checkImmutableFacts(
              section.type,
              entry,
              sourceRecord.entry,
              entryPath,
              issues,
            );
            metricReferenceText = sourceRecord.fullText;
          }
        } else {
          issues.push({
            code: "UNSOURCED_ENTRY",
            severity: "warning",
            path: entryPath,
            entryId: entry.id,
            message: `Entry "${entry.id}" in "${section.type}" has no sourceEntryId linking to the Master CV.`,
            suggestion:
              "Link every tailored entry back to its Master CV entry via sourceEntryId.",
          });
          metricReferenceText = masterIndex.fullCorpus;
        }
      }

      // Prose & metric checks per entry type
      const narrativeFields: Array<{
        text: string;
        subPath: string;
        isBullet: boolean;
      }> = [];

      switch (section.type) {
        case "summary": {
          const summaryEntry = section.entries[eIdx];
          if (summaryEntry) {
            const summaryWords = countWords(summaryEntry.content);
            if (summaryWords > policy.constraints.maxSummaryWords) {
              issues.push({
                code: "LENGTH_OVER_LIMIT",
                severity: "warning",
                path: `${entryPath}.content`,
                entryId: entry.id,
                message: `Summary is ${summaryWords} words (limit ${policy.constraints.maxSummaryWords} words).`,
                suggestion: "Condense the summary to 2–3 focused sentences.",
              });
            }
            narrativeFields.push({
              text: summaryEntry.content,
              subPath: `${entryPath}.content`,
              isBullet: false,
            });
          }
          break;
        }
        case "experience":
        case "projects": {
          const bulletEntry = section.entries[eIdx];
          if (bulletEntry) {
            if (bulletEntry.summary) {
              narrativeFields.push({
                text: bulletEntry.summary,
                subPath: `${entryPath}.summary`,
                isBullet: false,
              });
            }
            const nonEmptyBullets = bulletEntry.bullets.filter(
              (b) => b.trim().length > 0,
            );
            if (nonEmptyBullets.length > policy.constraints.maxBulletsPerEntry) {
              issues.push({
                code: "TOO_MANY_BULLETS",
                severity: "warning",
                path: `${entryPath}.bullets`,
                entryId: entry.id,
                message: `Entry has ${nonEmptyBullets.length} bullets (recommended at most ${policy.constraints.maxBulletsPerEntry}).`,
                suggestion:
                  "Keep only the highest-impact bullets relevant to the target role.",
              });
            }
            bulletEntry.bullets.forEach((bullet, bIdx) => {
              narrativeFields.push({
                text: bullet,
                subPath: `${entryPath}.bullets[${bIdx}]`,
                isBullet: true,
              });
            });
          }
          break;
        }
        case "education":
        case "volunteering":
        case "custom": {
          const bulletEntry = section.entries[eIdx];
          if (bulletEntry) {
            const nonEmptyBullets = bulletEntry.bullets.filter(
              (b) => b.trim().length > 0,
            );
            if (nonEmptyBullets.length > policy.constraints.maxBulletsPerEntry) {
              issues.push({
                code: "TOO_MANY_BULLETS",
                severity: "warning",
                path: `${entryPath}.bullets`,
                entryId: entry.id,
                message: `Entry has ${nonEmptyBullets.length} bullets (recommended at most ${policy.constraints.maxBulletsPerEntry}).`,
                suggestion:
                  "Keep only the highest-impact bullets relevant to the target role.",
              });
            }
            bulletEntry.bullets.forEach((bullet, bIdx) => {
              narrativeFields.push({
                text: bullet,
                subPath: `${entryPath}.bullets[${bIdx}]`,
                isBullet: true,
              });
            });
          }
          break;
        }
        case "publications":
        case "awards": {
          const summaryOnlyEntry = section.entries[eIdx];
          if (summaryOnlyEntry?.summary) {
            narrativeFields.push({
              text: summaryOnlyEntry.summary,
              subPath: `${entryPath}.summary`,
              isBullet: false,
            });
          }
          break;
        }
        default:
          break;
      }

      const sourceMetrics =
        metricReferenceText !== null
          ? extractMetricsFromText(metricReferenceText)
          : null;
      const sourceLower = metricReferenceText?.toLowerCase() ?? "";

      for (const field of narrativeFields) {
        checkProsePolicies(
          field.text,
          field.subPath,
          entry.id,
          field.isBullet,
          policy,
          issues,
        );

        if (sourceMetrics !== null) {
          const tailoredMetrics = extractMetricsFromText(field.text);
          for (const metric of tailoredMetrics) {
            if (!metricAppearsInSource(metric, sourceMetrics, sourceLower)) {
              issues.push({
                code: "UNVERIFIED_METRIC",
                severity: "warning",
                path: field.subPath,
                entryId: entry.id,
                message: `Metric "${metric.raw}" does not appear in the linked Master CV source text.`,
                suggestion: `Remove "${metric.raw}" or use only exact metrics present in the Master CV entry.`,
              });
            }
          }
        }
      }
    });
  });

  // 4. Document word-count limits
  const wordLimit =
    options?.targetPages === 1
      ? policy.constraints.maxWordsOnePage
      : policy.constraints.maxWordsTwoPages;

  if (totalWords > wordLimit) {
    issues.push({
      code: "LENGTH_OVER_LIMIT",
      severity: "warning",
      path: "sections",
      message: `Document contains ${totalWords} words, exceeding the ${wordLimit}-word target.`,
      suggestion:
        "Trim older or lower-relevance bullets to stay within the page budget.",
    });
  }

  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");

  return {
    valid: errors.length === 0,
    policyVersion: policy.version,
    errors,
    warnings,
    issues,
  };
}
