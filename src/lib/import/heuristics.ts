/**
 * Deterministic resume-parsing rules. Pure TypeScript: no Node, no I/O.
 *
 * Everything here is rule-based (regexes and keyword lists). EasyCV has no AI
 * of its own, so every judgement is explicit and each uncertain one produces a
 * warning the user reviews on the import screen.
 */

import type { CvSectionType } from "@/lib/cv/schema";

export interface ImportWarning {
  /** Stable machine-readable code, e.g. `NAME_NOT_FOUND`. */
  code: string;
  message: string;
}

/** Months in English plus common abbreviations. Keyed by lowercase name. */
const MONTHS: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

/** Section-heading rules. Order matters: the first match wins. */
const HEADING_RULES: ReadonlyArray<{
  type: CvSectionType;
  pattern: RegExp;
}> = [
  { type: "volunteering", pattern: /volunte(er|ering)(\s+(experience|work))?|community\s+(service|involvement)|\bcivic\b|extracurricular(\s+activities)?|co-?curricular(\s+activities)?/i },
  { type: "summary", pattern: /^(professional\s+|career\s+|executive\s+)?(summary|profile|objective|about(\s+me)?|highlights|overview|qualifications?|key\s+qualifications)$/i },
  { type: "experience", pattern: /(work|professional|employment|relevant|internship|leadership|industry)?\s*experience|work\s*history|employment\s*history|career\s*history|positions?\s*held|employment/i },
  { type: "education", pattern: /education|academic\s*(background|qualifications?)|degrees?|schooling|studies/i },
  { type: "skills", pattern: /^(technical\s+|key\s+|core\s+|programming\s+|primary\s+|software\s+|additional\s+|other\s+)?(skills?|skill\s*sets?|competenc(y|ies)|technologies|technical\s+(stack|skills)|tech\s*stack|tools|frameworks|expertise|proficiencies)(\s*(and|&)\s*(tools|technologies|frameworks|skills|competenc(y|ies)))?$/i },
  { type: "projects", pattern: /(personal\s+|key\s+|selected\s+|notable\s+|relevant\s+|academic\s+|open\s+source\s+|software\s+)?projects?/i },
  { type: "certifications", pattern: /certifications?|certificates?|licenses?|licences?|credentials|qualifications?\s*(earned|obtained)/i },
  { type: "publications", pattern: /publications?|research(\s+papers?)?|\bpapers?\b|articles|talks?\s*&?\s*publications/i },
  { type: "languages", pattern: /languages?|language\s+(skills|proficiency)|linguistic/i },
  { type: "awards", pattern: /awards?|honou?rs?(\s*&\s*awards?)?|recognitions?|achievements?|accomplishments?|accolades|prizes?/i },
];

/**
 * Words that may appear in a section heading. A line only counts as a heading
 * when every word is in this set, so an entry like "Food Bank Volunteer" is
 * not mistaken for the volunteering heading.
 */
const HEADING_WORDS: ReadonlySet<string> = new Set([
  "work", "professional", "employment", "relevant", "internship", "leadership", "industry",
  "experience", "experiences", "history", "career", "position", "positions", "held",
  "education", "educational", "academic", "background", "qualification", "qualifications",
  "degree", "degrees", "schooling", "studies", "coursework",
  "technical", "tech", "stack", "key", "core", "programming", "primary", "software",
  "additional", "other", "skill", "skills", "competency", "competencies", "technologies",
  "tools", "frameworks", "libraries", "databases", "expertise", "proficiencies",
  "personal", "selected", "notable", "open", "source", "project", "projects",
  "certification", "certifications", "certificate", "certificates", "license", "licenses",
  "licence", "licences", "credential", "credentials", "earned", "obtained",
  "publication", "publications", "research", "paper", "papers", "article", "articles",
  "talk", "talks", "language", "languages", "proficiency", "linguistic",
  "award", "awards", "honor", "honors", "honour", "honours", "recognition", "recognitions",
  "achievement", "achievements", "accomplishment", "accomplishments", "accolades", "prize", "prizes",
  "volunteer", "volunteers", "volunteering", "community", "service", "involvement", "civic",
  "extracurricular", "extracurriculars", "cocurricular", "activities", "organizations",
  "summary", "profile", "objective", "about", "me", "highlights", "overview", "and", "of",
  "the", "for", "my", "section", "based", "related", "development", "training", "courses",
  "course", "volunteered", "records", "record", "details", "information", "area", "areas",
]);

/** True when every word of the line is heading vocabulary. */
export function isHeadingPhrase(cleaned: string): boolean {
  const words = cleaned
    .toLowerCase()
    .replace(/&/g, " and ")
    .split(/[^a-z]+/)
    .filter((word) => word.length > 0);
  if (words.length === 0) return false;
  if (!words.every((word) => HEADING_WORDS.has(word))) {
    return false;
  }
  // "and", "of" and friends alone are not a heading.
  return words.some((word) => word.length >= 4 && !/^(and|the|for|with|from|based|related)$/.test(word));
}

/** Headings we recognise but that have no dedicated section type. */
const IGNORED_HEADINGS =
  /^(references|interests|hobbies|activities|personal\s+(details|information|profile|interests)|contact|contact\s+(info|information|details)|additional\s+information|affiliations|memberships?|clearances?|links|social|disclaimer|declaration|availability|visa\s+status|work\s+authorization)$/i;

export function normalizeLine(line: string): string {
  return line
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[\u00A0]/g, " ")
    .replace(/\s+$/g, "")
    .replace(/^\s+/g, "");
}

/** Strip a leading list marker; returns the remaining text and whether there was one. */
export function stripBulletMarker(line: string): { text: string; bullet: boolean } {
  const match = /^(\s*(?:[•●▪◆○◦■▫‣⁃·]|[-*+–—]\s|\d{1,2}[.)]\s))\s*(.*)$/.exec(line);
  if (!match) return { text: line, bullet: false };
  return { text: match[2] ?? "", bullet: true };
}

export interface HeadingMatch {
  type: CvSectionType | "ignored";
  /** The heading as printed, cleaned for reuse as a custom section title. */
  title: string;
}

/** Decide whether a single line is a section heading. */
export function matchHeading(line: string): HeadingMatch | null {
  const trimmed = normalizeLine(line);
  if (!trimmed || trimmed.length > 48) return null;
  if (/@|\d{4}/.test(trimmed)) return null;
  if (findDateRange(trimmed)) return null;

  const cleaned = trimmed
    .replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, "")
    .replace(/\s*[:\-–—]\s*$/g, "")
    .replace(/[|/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || /[,;.]/.test(cleaned)) return null;

  if (IGNORED_HEADINGS.test(cleaned)) {
    return { type: "ignored", title: cleaned };
  }
  if (!isHeadingPhrase(cleaned)) return null;
  // "Education & Training" and "Skills and Competencies" are matched on their
  // leading concept once the heading-only phrase check has passed.
  const core =
    cleaned
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/\s+and\s+[a-z]+/g, "")
      .replace(/\s+/g, " ")
      .trim() || cleaned;
  for (const rule of HEADING_RULES) {
    if (rule.pattern.test(cleaned) || rule.pattern.test(core)) {
      return { type: rule.type, title: cleaned };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const MONTH_RE = Object.keys(MONTHS)
  .sort((a, b) => b.length - a.length)
  .join("|");
const DATE_TOKEN = `(?:\\d{4}|(?:${MONTH_RE})\\.?\\s+\\d{4}|\\d{1,2}\\/\\d{4}|\\d{1,2}\\/\\d{1,2}\\/\\d{4})`;
const RANGE_END = `(?:${DATE_TOKEN}|present|current|now|ongoing|till\\s+date|until\\s+date|today)`;
const DATE_RANGE_RE = new RegExp(
  `(${DATE_TOKEN})\\s*(?:-|–|—|~|to|until|through|thru)\\s*(${RANGE_END})`,
  "i",
);
const CURRENT_RE = /^(present|current|now|ongoing|till\s+date|until\s+date|today)$/i;

export interface DateRange {
  start: string;
  /** Empty when the range is open-ended. */
  end: string;
  isCurrent: boolean;
  /** Character offsets of the whole range inside the line. */
  from: number;
  to: number;
}

export function formatYearMonth(year: number, month: number | null): string {
  if (month === null) return String(year);
  return `${year}-${String(month).padStart(2, "0")}`;
}

/** Normalize one date token to `YYYY-MM` (or `YYYY` when only a year is given). */
export function parseDateToken(token: string): string | null {
  const value = normalizeLine(token).replace(/\.$/, "").trim();
  const monthName = new RegExp(`^(${MONTH_RE})\\.?\\s+(\\d{4})$`, "i").exec(value);
  if (monthName) {
    return formatYearMonth(Number(monthName[2]), MONTHS[monthName[1]!.toLowerCase()] ?? null);
  }
  const yearMonth = /^(\d{4})[\s.-]+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*$/i.exec(
    value,
  );
  if (yearMonth) {
    const key = yearMonth[2]!.toLowerCase().slice(0, 4);
    return formatYearMonth(Number(yearMonth[1]), MONTHS[key === "sept" ? "sept" : key] ?? null);
  }
  const slashed = /^(\d{1,2})\/(\d{4})$/.exec(value);
  if (slashed) {
    const month = Number(slashed[1]);
    return month >= 1 && month <= 12
      ? formatYearMonth(Number(slashed[2]), month)
      : null;
  }
  const slashedFull = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (slashedFull) {
    const month = Number(slashedFull[1]);
    return month >= 1 && month <= 12
      ? formatYearMonth(Number(slashedFull[3]), month)
      : null;
  }
  if (/^\d{4}$/.test(value)) return value;
  return null;
}

/** Find the first date range (e.g. "Jan 2020 – Present") in a line. */
export function findDateRange(line: string): DateRange | null {
  const match = DATE_RANGE_RE.exec(line);
  if (!match) return null;
  const rawStart = match[1] ?? "";
  const rawEnd = match[2] ?? "";
  const start = parseDateToken(rawStart);
  if (start === null || match.index === undefined) return null;

  if (CURRENT_RE.test(rawEnd.trim())) {
    return { start, end: "", isCurrent: true, from: match.index, to: match.index + match[0].length };
  }
  const end = parseDateToken(rawEnd);
  if (end === null) return null;
  return { start, end, isCurrent: false, from: match.index, to: match.index + match[0].length };
}

// ---------------------------------------------------------------------------
// Contact details and identity
// ---------------------------------------------------------------------------

export const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE_RE = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{1,4}\)[\s.-]?)?\d{2,4}(?:[\s.-]?\d{2,4}){1,5}/;
const URL_RE = /\b(?:(?:https?:\/\/|www\.)[^\s<>"')\]]+|(?:[a-z0-9-]+\.)+(?:com|dev|io|me|net|org|co|ai|so|edu)\/[^\s<>"')\]]+)/gi;

/** Extract every absolute http(s) URL on a line, dropping trailing punctuation. */
export function findUrls(line: string): string[] {
  const urls: string[] = [];
  for (const match of line.matchAll(URL_RE)) {
    const raw = (match[0] ?? "").replace(/[.,;:!?]+$/g, "");
    const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    if (url.length <= 500) urls.push(url);
  }
  return urls;
}

/** Remove every matched URL (including bare domains like github.com/user) from a line. */
export function stripUrls(line: string): string {
  return line.replace(URL_RE, " ");
}

export function findEmail(line: string): string | null {
  const match = EMAIL_RE.exec(line);
  return match ? match[0].replace(/[.,;:!?]+$/g, "") : null;
}

export function findPhone(line: string): string | null {
  if (line.includes("@")) return null;
  const match = PHONE_RE.exec(line);
  if (!match) return null;
  const raw = match[0].trim();
  const digits = raw.replace(/[^\d]/g, "").length;
  const hasCountryPrefix = raw.startsWith("+") || raw.startsWith("(");
  // With a country prefix accept 7–15 digits; otherwise require at least 9 so
  // that figures such as "12 000 000" are not mistaken for a number.
  const minimum = hasCountryPrefix ? 7 : 9;
  return digits >= minimum && digits <= 15 ? raw : null;
}

const LINK_LABELS: Array<{ test: RegExp; label: string }> = [
  { test: /linkedin\.com/i, label: "LinkedIn" },
  { test: /github\.com/i, label: "GitHub" },
  { test: /gitlab\.com/i, label: "GitLab" },
  { test: /(behance|dribbble)\.(com|net)/i, label: "Portfolio" },
  { test: /(twitter|x)\.com/i, label: "X" },
  { test: /scholar\.google|researchgate|orcid/i, label: "Research" },
  { test: /stack(overflow|-exchange)\.com/i, label: "Stack Overflow" },
  { test: /dev\.to|medium\.com|hashnode/i, label: "Blog" },
];

/** A human label for a profile/personal URL, falling back to its host name. */
export function labelForUrl(url: string): string {
  for (const { test, label } of LINK_LABELS) {
    if (test.test(url)) return label;
  }
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Website";
  }
}

const LOCATION_RE = /^([A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){0,3}),\s*((?:[A-Z]{2})|(?:[A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){0,2}))$/;
const ROLE_KEYWORD_RE =
  /\b(engineer|developer|architect|manager|director|lead|intern|internship|scientist|analyst|designer|consultant|specialist|researcher|coordinator|officer|president|founder|ceo|cto|vp|professor|instructor|student|assistant|associate)\b/i;

/** True for lines like "Berlin, Germany" or "Austin, TX". */
export function looksLikeLocation(line: string): boolean {
  const trimmed = normalizeLine(line);
  if (trimmed.length > 60 || !LOCATION_RE.test(trimmed)) return false;
  if (ROLE_KEYWORD_RE.test(trimmed)) return false;
  return true;
}

/** True for a plausible person name: 1–5 letter-only words. */
export function looksLikePersonName(line: string): boolean {
  const trimmed = normalizeLine(line);
  if (!trimmed || trimmed.length > 60) return false;
  if (/[\d@|•]/.test(trimmed) || findDateRange(trimmed)) return false;
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length < 1 || words.length > 5) return false;
  return words.every((word) => /^[A-Z][A-Za-z'.-]*$|^[a-z'.-]+$|^[A-Z]\.$/.test(word));
}

// ---------------------------------------------------------------------------
// Entry shape rules
// ---------------------------------------------------------------------------

const COMPANY_SUFFIX_RE =
  /\b(inc|llc|ltd|limited|gmbh|co|corp|corporation|company|group|labs|lab|technologies|systems|solutions|consulting|consultancy|agency|studio|partners|ventures|holdings|bank|university|college|institute|foundation|s.a\.|s\.l\.|ag|bv|pty|plc)\b\.?$/i;
const ORG_KEYWORD_RE =
  /\b(society|association|club|charity|ngo|non-?profit|foundation|community|church|volunteer(s|ing)?|red cross|scouts|trust|initiative|outreach|university|college|institute)\b/i;
const DEGREE_RE =
  /\b(ph\.?d|m\.?d|mba|msc|m\.?sc|m\.?s\.?|ms|ma|m\.?a\.?|m\.?eng|m\.?ed|b\.?sc|bsc|bs|b\.?s\.?|b\.?a\.?|ba|b\.?eng|b\.?e\.?|b\.?b\.?a|bba|b\.?tech|btech|m\.?tech|mtech|b\.?com|m\.?com|b\.?ca|ca|associate|bachelor|master|diploma|high\s+school|ged|a-?levels?|abitur|matura|baccalaureate|licenc[ei]|ingenieur|certificate|fellowship)\b/i;
const GPA_RE = /\bGPA\b|grade\s+point|\bC?GPA\b/i;
const HONORS_RE = /\b(cum\s+laude|magna\s+cum\s+laude|summa\s+cum\s+laude|with\s+honou?rs?|honou?rs?|distinction|first\s+class|dean'?s\s+list)\b/i;
const PROFICIENCY_RULES: Array<{ test: RegExp; level: string }> = [
  { test: /\bnative|mother\s+tongue|bilingual|native\s+speaker/i, level: "native" },
  { test: /\bfluent|proficient|advanced|mastery|c2\b|c1\b|full\s+professional/i, level: "fluent" },
  { test: /\bprofessional|upper\s+intermediate|b2\b|b1\+|working\s+proficiency/i, level: "professional" },
  { test: /\bconversational|intermediate|b1\b|a2\+|limited\s+working/i, level: "conversational" },
  { test: /\belementary|basic|beginner|novice|a1\b|a2\b|beginner\s+level/i, level: "elementary" },
];

/** Map free-text proficiency ("Fluent", "B2", "native speaker") to a schema level. */
export function mapLanguageProficiency(text: string): string | null {
  for (const rule of PROFICIENCY_RULES) {
    if (rule.test.test(text)) return rule.level;
  }
  return null;
}

/** Split a header line into its parts: "Role | Company", "Role at Company", "Role\tCompany". */
export function splitHeaderParts(line: string): string[] {
  return line
    .split(/\s+\|\s+|\t+|\s+at\s+|\s+–\s+|\s+—\s+|\s+·\s+|\s+-\s+|\s+\/\s+/)
    .map((part) => normalizeLine(part).replace(/\s+/g, " "))
    .filter((part) => part.length > 0 && !findDateRange(part));
}

export function looksLikeCompany(text: string): boolean {
  return COMPANY_SUFFIX_RE.test(normalizeLine(text).trim()) || ORG_KEYWORD_RE.test(text);
}

export function looksLikeDegree(text: string): boolean {
  return DEGREE_RE.test(text);
}

export function looksLikeGpa(text: string): boolean {
  return GPA_RE.test(text);
}

export function looksLikeHonors(text: string): boolean {
  return HONORS_RE.test(text);
}

/** Pull a trailing "(City, Country)" or "City, Country" location off a line. */
export function extractLocation(line: string): { rest: string; location: string } {
  const trimmed = normalizeLine(line);
  const paren = /^(.*?)\s*\(([^()]{2,80})\)\s*$/.exec(trimmed);
  if (paren && !looksLikeDegree(paren[2] ?? "")) {
    return { rest: normalizeLine(paren[1] ?? ""), location: normalizeLine(paren[2] ?? "") };
  }
  return { rest: trimmed, location: "" };
}

/** Split "B.Sc. in Computer Science" into degree and field. */
export function splitDegree(text: string): { degree: string; field: string } {
  const cleaned = normalizeLine(text).replace(/\s+/g, " ");
  const match = /^(.*?)\s+(?:in|of|–|-|—|,)\s+(.+)$/.exec(cleaned);
  if (match && looksLikeDegree(match[1] ?? "")) {
    return { degree: normalizeLine(match[1] ?? ""), field: normalizeLine(match[2] ?? "") };
  }
  const prefix =
    /^\s*(ph\.?d|m\.?d|mba|msc|m\.?sc|m\.?s\.?|ms|b\.?sc|bsc|b\.?s\.?|bs|b\.?a\.?|ba|m\.?a\.?|ma|b\.?eng|m\.?eng|b\.?tech|m\.?tech|b\.?com|m\.?com|b\.?b\.?a|bba|bca|mca)\.?\s+([^\s.].*)$/i.exec(
      cleaned,
    );
  if (prefix) {
    return { degree: normalizeLine(prefix[1] ?? ""), field: normalizeLine(prefix[2] ?? "") };
  }
  return { degree: cleaned, field: "" };
}

/** Split a skills line into individual skills. */
export function splitSkillList(text: string): string[] {
  return text
    .split(/\s*(?:,|;|•|▪|◦|\||·)\s*|\s+\/\s+|\s{2,}/)
    .map((skill) => normalizeLine(skill).replace(/\s+/g, " ").replace(/^[-–—]+|[-–—]+$/g, "").trim())
    .filter((skill) => skill.length > 0 && skill.length <= 100);
}

/** Strip surrounding quote marks from publication or project titles. */
/** Remove trailing separators left behind when a date is cut off a line. */
export function stripTrailingSeparators(text: string): string {
  return normalizeLine(text).replace(/[\s|,;•·–—-]+$/g, "");
}

export function stripQuotes(text: string): string {
  return normalizeLine(text).replace(/^[\"“”'']+|[\"“”'']+$/g, "").trim();
}
