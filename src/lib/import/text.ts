/**
 * Resume text → `CvDocument`, using only deterministic rules.
 *
 * Input is plain text with one line per resume line (as produced by the DOCX
 * and PDF extractors or pasted by the user). Output is a best-effort document
 * plus warnings for every uncertain judgement. Nothing here is "smart": the
 * user reviews and corrects the result on the import screen.
 */

import {
  CV_SCHEMA_VERSION,
  cvDocumentSchema,
  cvSectionSchema,
  type CvDocument,
  type CvEntry,
  type CvLink,
  type CvSection,
  type CvSectionType,
} from "@/lib/cv/schema";
import {
  findDateRange,
  findEmail,
  findPhone,
  findUrls,
  formatYearMonth,
  labelForUrl,
  looksLikeCompany,
  looksLikeDegree,
  looksLikeGpa,
  looksLikeHonors,
  looksLikeLocation,
  looksLikePersonName,
  mapLanguageProficiency,
  matchHeading,
  normalizeLine,
  splitDegree,
  splitHeaderParts,
  splitSkillList,
  stripBulletMarker,
  stripQuotes,
  stripTrailingSeparators,
  stripUrls,
  type DateRange,
  type ImportWarning,
} from "./heuristics";

export type { ImportWarning } from "./heuristics";

export interface ResumeParseResult {
  document: CvDocument;
  warnings: ImportWarning[];
  stats: {
    /** Non-empty lines in the input. */
    lineCount: number;
    sectionsFound: number;
    entriesFound: number;
  };
}

export interface ParseResumeTextOptions {
  /** A name suggested by the extractor (e.g. the largest-font line of a PDF). */
  nameHint?: string | null;
  /** Optional map of normalized lowercase line text -> hyperlink URL extracted from PDF annotations. */
  lineLinks?: Readonly<Record<string, string>>;
}

function lookupLineUrl(
  candidates: readonly string[],
  lineLinks?: Readonly<Record<string, string>>,
): string {
  if (!lineLinks) return "";
  for (const candidate of candidates) {
    const key = normalizeLine(candidate).toLowerCase();
    if (key && lineLinks[key]) {
      return lineLinks[key];
    }
  }
  return "";
}

interface InputLine {
  text: string;
  bullet: boolean;
  /** A blank line preceded this line in the source. */
  startsParagraph: boolean;
}

interface ParsedSection {
  type: CvSectionType;
  title: string;
  lines: InputLine[];
}

/**
 * A section as the rule-based builders assemble it. Builders are not asked to
 * satisfy the discriminated `CvSection` union by hand: the whole document is
 * validated with `cvDocumentSchema` at the end of `parseResumeText`.
 */
type DraftSection = Record<string, unknown>;

const MAX_SECTION_ENTRIES: Record<CvSectionType, number> = {
  summary: 5,
  experience: 50,
  education: 30,
  skills: 30,
  projects: 40,
  certifications: 40,
  publications: 50,
  languages: 30,
  awards: 30,
  volunteering: 30,
  custom: 40,
};

const SECTION_TITLES: Record<CvSectionType, string> = {
  summary: "Summary",
  experience: "Experience",
  education: "Education",
  skills: "Skills",
  projects: "Projects",
  certifications: "Certifications",
  publications: "Publications",
  languages: "Languages",
  awards: "Awards",
  volunteering: "Volunteering",
  custom: "Additional",
};

function clip(value: string, max: number): string {
  const trimmed = value.trim();
  return trimmed.length > max ? `${trimmed.slice(0, max - 1).trimEnd()}…` : trimmed;
}

function toInputLines(text: string): InputLine[] {
  const lines: InputLine[] = [];
  let previousBlank = true;
  for (const raw of text.split(/\r?\n/)) {
    const normalized = normalizeLine(raw);
    if (!normalized) {
      previousBlank = true;
      continue;
    }
    const { text: content, bullet } = stripBulletMarker(normalized);
    const cleaned = clip(content.replace(/\s+/g, " ").trim(), 4000);
    if (!cleaned) continue;
    lines.push({ text: cleaned, bullet, startsParagraph: previousBlank });
    previousBlank = false;
  }
  return lines;
}

/** Split the resume into a header block and recognized sections. */
function segment(lines: InputLine[]): { header: InputLine[]; sections: ParsedSection[]; skippedHeadings: string[] } {
  const header: InputLine[] = [];
  const sections: ParsedSection[] = [];
  const skippedHeadings: string[] = [];
  let current: ParsedSection | null = null;
  let skipping = false;

  for (const line of lines) {
    const heading = line.bullet ? null : matchHeading(line.text);
    if (heading) {
      if (heading.type === "ignored") {
        skipping = true;
        skippedHeadings.push(heading.title);
        current = null;
        continue;
      }
      skipping = false;
      const type: CvSectionType = heading.type;
      current = { type, title: SECTION_TITLES[type], lines: [] };
      sections.push(current);
      continue;
    }
    if (skipping) continue;
    if (current) current.lines.push(line);
    else header.push(line);
  }

  return { header, sections, skippedHeadings };
}

// ---------------------------------------------------------------------------
// Header → basics
// ---------------------------------------------------------------------------

interface ParsedBasics {
  basics: CvDocument["basics"];
  /** Long header paragraphs that look like a summary. */
  summaryText: string[];
  warnings: ImportWarning[];
}

function parseBasics(header: InputLine[], nameHint?: string | null): ParsedBasics {
  const warnings: ImportWarning[] = [];
  let email = "";
  let phone = "";
  const links: CvLink[] = [];
  const seenUrls = new Set<string>();
  const leftover: string[] = [];

  for (const line of header) {
    let text = line.text;
    const foundEmail = findEmail(text);
    if (foundEmail && !email) email = clip(foundEmail, 254);
    text = text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, " ");

    const foundUrls = findUrls(text);
    for (const url of foundUrls) {
      if (!seenUrls.has(url) && links.length < 10) {
        seenUrls.add(url);
        links.push({ label: clip(labelForUrl(url), 80), url });
      }
    }
    text = stripUrls(text);

    const foundPhone = findPhone(text);
    if (foundPhone && !phone) {
      phone = clip(foundPhone, 50);
      text = text.replace(foundPhone, " ");
    }

    const rawFragments = text
      .split(/\s*[|•·▪]\s*/)
      .map((part) =>
        part
          .replace(/^[\s|•·▪()/,;-]+|[\s|•·▪()/,;-]+$/g, "")
          .replace(/\s+/g, " ")
          .trim(),
      )
      .filter(Boolean);

    const hasContactToken =
      Boolean(foundEmail) ||
      foundUrls.length > 0 ||
      Boolean(foundPhone) ||
      rawFragments.some((part) => looksLikeLocation(part));

    if (hasContactToken) {
      // Split contact bars delimited by | / • / · / ▪ so location and leftover
      // fragments are evaluated independently.
      for (const piece of rawFragments) {
        leftover.push(piece);
      }
    } else {
      // Keep multi-part headlines like "AI ENGINEER | APPLIED AI | LLM & AGENTIC SYSTEMS" intact.
      const intact = text
        .replace(/^[\s|•·▪()/,;-]+|[\s|•·▪()/,;-]+$/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (intact) leftover.push(intact);
    }
  }

  let fullName = "";
  if (nameHint && looksLikePersonName(nameHint)) {
    fullName = clip(nameHint, 140);
  }
  // The name line must not be reused as the headline below.
  const nameKey = fullName.trim().toLowerCase();
  let location = "";
  let headline = "";
  const summaryText: string[] = [];
  let skipped = 0;

  for (const candidate of leftover) {
    if (nameKey && candidate.trim().toLowerCase() === nameKey) continue;
    if (candidate.length >= 80) {
      summaryText.push(candidate);
      continue;
    }
    if (!location && looksLikeLocation(candidate)) {
      location = clip(candidate, 140);
      continue;
    }
    if (!fullName && looksLikePersonName(candidate)) {
      fullName = clip(candidate, 140);
      continue;
    }
    if (!headline && !findDateRange(candidate) && !looksLikeDegree(candidate)) {
      headline = clip(candidate, 180);
      continue;
    }
    skipped += 1;
  }

  if (!fullName) warnings.push({ code: "NAME_NOT_FOUND", message: "Could not tell which line is your name. Please enter it." });
  if (!email) warnings.push({ code: "EMAIL_NOT_FOUND", message: "No email address was found." });
  if (!phone) warnings.push({ code: "PHONE_NOT_FOUND", message: "No phone number was found." });
  if (!location) warnings.push({ code: "LOCATION_NOT_FOUND", message: "No location (e.g. \"City, Country\") was found." });
  if (!headline) warnings.push({ code: "HEADLINE_NOT_FOUND", message: "No headline was found under the name." });
  if (skipped > 0) {
    warnings.push({ code: "HEADER_LINES_SKIPPED", message: `${skipped} header line(s) could not be placed. Please re-add anything missing.` });
  }

  return {
    basics: { fullName, headline, email, phone, location, links },
    summaryText,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Dated entries (experience, education, volunteering)
// ---------------------------------------------------------------------------

interface DraftDatedEntry {
  header: string[];
  rawLines: string[];
  locationAfterDate: string;
  start: string;
  end: string;
  isCurrent: boolean;
  bullets: string[];
  plain: string[];
  dated: boolean;
}

function looksLikeBulletContinuation(
  line: InputLine,
  previousBullet: string,
): boolean {
  if (line.bullet || line.startsParagraph) return false;
  if (findDateRange(line.text)) return false;
  if (looksLikeLocation(line.text)) return false;
  if (looksLikeGpa(line.text)) return false;
  if (/\s*\|\s*/.test(line.text)) return false;
  if (/^[a-z]/.test(line.text)) return true;
  if (!/[.!?]$/.test(previousBullet.trim())) return true;
  return false;
}

function collectDatedEntries(lines: InputLine[]): DraftDatedEntry[] {
  const entries: DraftDatedEntry[] = [];
  let pending: string[] = [];
  let current: DraftDatedEntry | null = null;

  const undated = (header: string[]): DraftDatedEntry => ({
    header,
    rawLines: [...header],
    locationAfterDate: "",
    start: "",
    end: "",
    isCurrent: false,
    bullets: [],
    plain: [],
    dated: false,
  });

  const flushPending = (): void => {
    if (pending.length === 0) return;
    if (!current) {
      current = undated([]);
      entries.push(current);
    }
    for (const text of pending) {
      // Lines before any bullet are the entry's own description; keep order.
      current.plain.push(text);
    }
    pending = [];
  };

  for (const line of lines) {
    const range: DateRange | null = line.bullet ? null : findDateRange(line.text);
    if (range) {
      const before = stripTrailingSeparators(line.text.slice(0, range.from));
      const after = normalizeLine(line.text.slice(range.to));
      current = {
        header: [...pending, ...(before ? [before] : [])],
        rawLines: [...pending, line.text, ...(before ? [before] : [])],
        locationAfterDate: after,
        start: range.start,
        end: range.end,
        isCurrent: range.isCurrent,
        bullets: [],
        plain: [],
        dated: true,
      };
      pending = [];
      entries.push(current);
      continue;
    }
    if (line.bullet) {
      flushPending();
      if (!current) {
        current = undated([]);
        entries.push(current);
      }
      current.bullets.push(clip(line.text, 1000));
      continue;
    }
    // Capture a standalone location line right beneath a date header (e.g.
    // right-aligned "Dhaka, Bangladesh" detached from line 2 of a PDF entry).
    if (
      current &&
      current.dated &&
      !current.locationAfterDate &&
      current.bullets.length === 0 &&
      pending.length === 0 &&
      looksLikeLocation(line.text)
    ) {
      current.locationAfterDate = line.text;
      continue;
    }
    // Capture GPA/honors immediately onto the active dated entry so they never
    // drift into the next entry's header when there are no bullets.
    if (
      current &&
      current.dated &&
      pending.length === 0 &&
      (looksLikeGpa(line.text) || looksLikeHonors(line.text))
    ) {
      current.plain.push(line.text);
      continue;
    }
    // Join wrapped bullet continuation lines directly onto the active bullet.
    if (
      current &&
      current.bullets.length > 0 &&
      pending.length === 0 &&
      looksLikeBulletContinuation(
        line,
        current.bullets[current.bullets.length - 1] ?? "",
      )
    ) {
      const idx = current.bullets.length - 1;
      current.bullets[idx] = clip(`${current.bullets[idx] ?? ""} ${line.text}`, 1000);
      continue;
    }
    pending.push(line.text);
  }
  flushPending();
  return entries;
}

function headerTokens(
  entry: DraftDatedEntry,
  lineLinks?: Readonly<Record<string, string>>,
): { tokens: string[]; location: string; url: string } {
  const tokens: string[] = [];
  let location = "";
  let url = lookupLineUrl(entry.rawLines, lineLinks);
  const paren = /^(.*?)\s*\(([^()]{2,80})\)\s*$/;
  for (const raw of entry.header) {
    let text = raw;
    const urls = findUrls(text);
    if (!url && urls[0]) {
      url = urls[0];
      text = text.replace(urls[0], " ");
    }
    const match = paren.exec(normalizeLine(text));
    if (match && !looksLikeDegree(match[2] ?? "")) {
      if (!location) location = normalizeLine(match[2] ?? "");
      text = match[1] ?? "";
    }
    const dashed = /^(.*?)\s+[–—·]\s+(.+)$/.exec(normalizeLine(text));
    if (dashed && !location && looksLikeLocation(dashed[2] ?? "")) {
      location = normalizeLine(dashed[2] ?? "");
      text = dashed[1] ?? "";
    }
    if (!location && entry.header.length > 1) {
      const loc = looksLikeLocation(text) ? text : "";
      if (loc) {
        location = loc;
        text = "";
      }
    }

    // Handle "Role, Company" and "Role - Internship, Company" before splitting
    // on inner hyphens (" - "), while preserving "University of Texas, Austin"
    // where the left side is a company/institution and the right side is a city.
    const trimmedText = normalizeLine(text);
    const hasMajorDelimiter = /\s+\|\s+|\t+|\s+at\s+|\s+[–—·]\s+|\s+\/\s+/.test(
      trimmedText,
    );
    const commaMatch = !hasMajorDelimiter
      ? /^(.{2,120}),\s+(.{2,120})$/.exec(trimmedText)
      : null;
    if (commaMatch && !looksLikeLocation(trimmedText)) {
      const left = normalizeLine(commaMatch[1] ?? "");
      const right = normalizeLine(commaMatch[2] ?? "");
      const placeOnly = /^[A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+)?$/.test(right);
      if (
        placeOnly &&
        trimmedText.length <= 60 &&
        looksLikeCompany(left) &&
        !looksLikeDegree(left) &&
        !looksLikeCompany(right)
      ) {
        // "University of Texas, Austin" / "Acme Corp, Berlin"
        if (!location) location = right;
        tokens.push(left);
        continue;
      }
      if (!/\b(inc|llc|ltd|corp|co|gmbh)\.?$/i.test(left)) {
        tokens.push(left, right);
        continue;
      }
    }

    const parts = splitHeaderParts(text);
    for (const part of parts) tokens.push(part);
  }
  if (!location && entry.locationAfterDate.length <= 80 && !/^\d/.test(entry.locationAfterDate)) {
    location = entry.locationAfterDate;
  }
  return { tokens: tokens.slice(0, 3), location: clip(location, 200), url };
}

function buildExperienceSection(
  lines: InputLine[],
  warnings: ImportWarning[],
  lineLinks?: Readonly<Record<string, string>>,
): DraftSection {
  const entries: CvEntry[] = [];
  for (const draft of collectDatedEntries(lines)) {
    const { tokens, location, url } = headerTokens(draft, lineLinks);
    let role = tokens[0] ?? "";
    let company = tokens[1] ?? "";
    if (tokens[0] && !tokens[1] && looksLikeCompany(tokens[0])) {
      company = tokens[0];
      role = "";
    }
    if (tokens[0] && tokens[1] && looksLikeCompany(tokens[0]) && !looksLikeCompany(tokens[1])) {
      company = tokens[0];
      role = tokens[1];
    }
    if (!role && !company) {
      const [first, ...rest] = draft.plain;
      role = clip(first ?? "", 200);
      draft.plain = rest;
      if (!role) {
        warnings.push({ code: "EXPERIENCE_WITHOUT_TITLE", message: "An experience entry has no role or company. Please fill it in or remove it." });
      }
    }
    if (!draft.dated) {
      warnings.push({ code: "EXPERIENCE_WITHOUT_DATES", message: `No dates were found for "${role || company || "an experience entry"}".` });
    }
    let summary: string | undefined;
    let bullets = draft.bullets;
    if (draft.plain.length > 0 && draft.bullets.length > 0) {
      summary = clip(draft.plain.join(" "), 2000);
    } else {
      bullets = [...draft.plain, ...draft.bullets];
    }
    entries.push({
      id: `imp-exp-${entries.length + 1}`,
      company: clip(company, 200),
      role: clip(role, 200),
      location: clip(location, 200),
      startDate: clip(draft.start, 40),
      endDate: draft.end ? clip(draft.end, 40) : undefined,
      isCurrent: draft.dated ? draft.isCurrent : undefined,
      url: url || undefined,
      ...(summary ? { summary } : {}),
      bullets: bullets.slice(0, 30),
    });
  }
  return {
    id: "imp-sec-experience",
    type: "experience",
    title: SECTION_TITLES.experience,
    visible: true,
    entries: entries.slice(0, MAX_SECTION_ENTRIES.experience),
  };
}

function buildEducationSection(lines: InputLine[], warnings: ImportWarning[]): DraftSection {
  const entries: CvEntry[] = [];
  for (const draft of collectDatedEntries(lines)) {
    let institution = "";
    let degree = "";
    let field = "";
    let location = "";
    let gpa: string | undefined;
    const extras: string[] = [];

    const classify = (text: string, allowInstitution: boolean): void => {
      const cleaned = normalizeLine(text).replace(/\s*\([^()]*\)\s*$/, (whole) => {
        const inner = whole.slice(1, -1).trim();
        if (!location && !looksLikeDegree(inner)) location = inner;
        return " ";
      }).trim();
      if (!cleaned) return;
      if (looksLikeGpa(cleaned)) {
        gpa = clip(cleaned, 40);
        return;
      }
      if (looksLikeDegree(cleaned)) {
        const split = splitDegree(cleaned);
        degree = clip(split.degree, 200);
        field = clip(split.field, 200);
        return;
      }
      if (!institution && allowInstitution) {
        institution = cleaned;
        return;
      }
      extras.push(cleaned);
    };

    const { tokens: header, location: headerLocation } = headerTokens(draft);
    for (const token of header) classify(token, true);
    if (!location) location = headerLocation;
    for (const text of draft.plain) classify(text, true);
    for (const bullet of draft.bullets) extras.push(bullet);

    if (!institution && degree) {
      warnings.push({ code: "EDUCATION_WITHOUT_INSTITUTION", message: `No institution was found for "${degree}".` });
    }
    const honors = extras.find((text) => looksLikeHonors(text));
    const bullets = extras.filter((text) => text !== honors).slice(0, 20);
    const resolvedEndDate = draft.end
      ? clip(draft.end, 40)
      : draft.isCurrent
        ? "Present"
        : undefined;
    entries.push({
      id: `imp-edu-${entries.length + 1}`,
      institution: clip(institution, 200),
      degree: clip(degree, 200),
      field: field || undefined,
      location: location ? clip(location, 200) : undefined,
      startDate: draft.start ? clip(draft.start, 40) : undefined,
      endDate: resolvedEndDate,
      ...(gpa ? { gpa } : {}),
      ...(honors ? { honors: clip(honors, 300) } : {}),
      bullets,
    });
  }
  return {
    id: "imp-sec-education",
    type: "education",
    title: SECTION_TITLES.education,
    visible: true,
    entries: entries.slice(0, MAX_SECTION_ENTRIES.education),
  };
}

function buildVolunteeringSection(lines: InputLine[], warnings: ImportWarning[]): DraftSection {
  const entries: CvEntry[] = [];
  for (const draft of collectDatedEntries(lines)) {
    const { tokens, location } = headerTokens(draft);
    const first = tokens[0] ?? "";
    const second = tokens[1] ?? "";
    const organizationFirst = looksLikeCompany(first) || /volunteer/i.test(second);
    const organization = organizationFirst ? first : second;
    const role = organizationFirst ? second : first;
    if (!organization && !role) {
      warnings.push({ code: "VOLUNTEERING_WITHOUT_TITLE", message: "A volunteering entry has no organization or role." });
    }
    if (!draft.dated) {
      warnings.push({ code: "VOLUNTEERING_WITHOUT_DATES", message: `No dates were found for "${role || organization || "a volunteering entry"}".` });
    }
    entries.push({
      id: `imp-vol-${entries.length + 1}`,
      organization: clip(organization, 200),
      role: clip(role, 200),
      location: location ? clip(location, 200) : undefined,
      startDate: draft.start ? clip(draft.start, 40) : undefined,
      endDate: draft.end ? clip(draft.end, 40) : undefined,
      isCurrent: draft.dated ? draft.isCurrent : undefined,
      bullets: [...draft.plain, ...draft.bullets].slice(0, 20),
    });
  }
  return {
    id: "imp-sec-volunteering",
    type: "volunteering",
    title: SECTION_TITLES.volunteering,
    visible: true,
    entries: entries.slice(0, MAX_SECTION_ENTRIES.volunteering),
  };
}

// ---------------------------------------------------------------------------
// List-like sections
// ---------------------------------------------------------------------------

function buildSkillsSection(lines: InputLine[], warnings: ImportWarning[]): DraftSection {
  const rawGroups: Array<{ category: string; rawText: string }> = [];
  for (const line of lines) {
    const labeled = /^([^:]{2,60}):\s*(.*)$/.exec(line.text);
    if (labeled) {
      rawGroups.push({
        category: clip(normalizeLine(labeled[1] ?? ""), 120),
        rawText: normalizeLine(labeled[2] ?? ""),
      });
    } else if (rawGroups.length === 0) {
      rawGroups.push({ category: "", rawText: line.text });
    } else {
      const active = rawGroups[rawGroups.length - 1]!;
      active.rawText = active.rawText
        ? `${active.rawText} ${line.text}`
        : line.text;
    }
  }
  const groups: Array<{ category: string; skills: string[] }> = rawGroups.map(
    (raw) => {
      const skills: string[] = [];
      for (const skill of splitSkillList(raw.rawText)) {
        if (!skills.includes(skill)) skills.push(skill);
      }
      return { category: raw.category, skills };
    },
  );
  // Keep every group inside the schema's 60-skill limit.
  const flat: Array<{ category: string; skills: string[] }> = [];
  for (const group of groups) {
    for (let i = 0; i < group.skills.length; i += 60) {
      flat.push({
        category: clip(i === 0 ? group.category : `${group.category} (cont.)`.trim(), 120),
        skills: group.skills.slice(i, i + 60),
      });
    }
  }
  if (flat.length === 0) {
    warnings.push({ code: "SKILLS_EMPTY", message: "The skills section did not contain any skills." });
  }
  return {
    id: "imp-sec-skills",
    type: "skills",
    title: SECTION_TITLES.skills,
    visible: true,
    entries: flat.slice(0, MAX_SECTION_ENTRIES.skills).map((group, index) => ({
      id: `imp-skl-${index + 1}`,
      category: group.category,
      skills: group.skills,
    })),
  };
}

/** Split "English, German, French" or "English: native, German: fluent" into one piece per language. */
function splitLanguagePieces(text: string): string[] {
  const commaParts = text.split(/\s*,\s*/).filter(Boolean);
  if (commaParts.length <= 1) return [text];
  const eachHasLevel = commaParts.every((part) => /^[A-Za-z][A-Za-z ]*\s*[:（(]/.test(part));
  if (eachHasLevel || !mapLanguageProficiency(text)) return commaParts;
  return [text];
}

function buildLanguagesSection(lines: InputLine[], warnings: ImportWarning[]): DraftSection {
  const entries: Array<Record<string, unknown>> = [];
  for (const line of lines) {
    for (const piece of splitLanguagePieces(line.text)) {
      const [namePart = "", ...levelParts] = piece.split(/\s*(?::|\(|[–—-])\s*/);
      const language = clip(normalizeLine(namePart).replace(/[).]+$/, ""), 100);
      if (!language) continue;
      const level = mapLanguageProficiency(levelParts.join(" ")) ?? mapLanguageProficiency(piece);
      if (!level) {
        warnings.push({
          code: "LANGUAGE_LEVEL_ASSUMED",
          message: `No level was found for "${language}"; it was set to "professional".`,
        });
      }
      entries.push({
        id: `imp-lng-${entries.length + 1}`,
        language,
        proficiency: level ?? "professional",
      });
    }
  }
  return {
    id: "imp-sec-languages",
    type: "languages",
    title: SECTION_TITLES.languages,
    visible: true,
    entries: entries.slice(0, MAX_SECTION_ENTRIES.languages),
  };
}

interface NamedDatedItem {
  name: string;
  issuer: string;
  date: string;
}

function parseNamedDatedItems(lines: InputLine[]): NamedDatedItem[] {
  const items: NamedDatedItem[] = [];
  const sources = lines.some((line) => line.bullet) ? lines.filter((line) => line.bullet) : lines;
  for (const line of sources) {
    let text = line.text;
    let date = "";
    const range = findDateRange(text);
    const tail = /(?:^|\s)(\d{4})\s*$/.exec(text);
    const monthYear = /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4})\s*$/i.exec(text);
    if (range && range.from >= text.length - 30) {
      date = range.start;
      text = normalizeLine(text.slice(0, range.from));
    } else if (monthYear) {
      date = monthYear[1] ?? "";
      text = normalizeLine(text.slice(0, monthYear.index));
    } else if (tail && text.length - (tail.index ?? 0) <= 6) {
      date = tail[1] ?? "";
      text = normalizeLine(text.slice(0, tail.index));
    }
    const parts = text.split(/\s+[|–—-]\s+|\s+-\s+/, 2);
    const name = clip(stripQuotes(normalizeLine(parts[0] ?? "")), 200);
    const issuerPart = normalizeLine(parts[1] ?? "").replace(/[,;.:\s]+$/, "");
    if (!name) continue;
    items.push({ name, issuer: issuerPart.length <= 120 ? clip(issuerPart, 200) : "", date: clip(date, 40) });
  }
  return items;
}

function buildCertificationsSection(lines: InputLine[]): DraftSection {
  return {
    id: "imp-sec-certifications",
    type: "certifications",
    title: SECTION_TITLES.certifications,
    visible: true,
    entries: parseNamedDatedItems(lines)
      .slice(0, MAX_SECTION_ENTRIES.certifications)
      .map((item, index) => ({
        id: `imp-crt-${index + 1}`,
        name: item.name,
        issuer: item.issuer,
        ...(item.date ? { issueDate: item.date } : {}),
      })),
  };
}

function buildAwardsSection(lines: InputLine[]): DraftSection {
  return {
    id: "imp-sec-awards",
    type: "awards",
    title: SECTION_TITLES.awards,
    visible: true,
    entries: parseNamedDatedItems(lines)
      .slice(0, MAX_SECTION_ENTRIES.awards)
      .map((item, index) => ({
        id: `imp-awd-${index + 1}`,
        title: item.name,
        issuer: item.issuer,
        ...(item.date ? { date: item.date } : {}),
      })),
  };
}

function buildPublicationsSection(lines: InputLine[]): DraftSection {
  return {
    id: "imp-sec-publications",
    type: "publications",
    title: SECTION_TITLES.publications,
    visible: true,
    entries: lines
      .slice(0, MAX_SECTION_ENTRIES.publications)
      .map((line, index) => ({
        id: `imp-pub-${index + 1}`,
        title: clip(stripQuotes(line.text), 300),
        publisher: "",
      })),
  };
}

function buildProjectsSection(
  lines: InputLine[],
  lineLinks?: Readonly<Record<string, string>>,
): DraftSection {
  const drafts: Array<{
    name: string;
    url: string;
    bullets: string[];
    technologies: string[];
    summary: string[];
  }> = [];
  let current: (typeof drafts)[number] | null = null;

  const parseProjectHeader = (raw: string) => {
    const pipeMatch = /^(.+?)\s*\|\s*(.+)$/.exec(raw);
    if (pipeMatch) {
      const name = stripQuotes(normalizeLine(pipeMatch[1] ?? ""));
      const techText = normalizeLine(pipeMatch[2] ?? "").replace(/[,;]+$/, "");
      const technologies = splitSkillList(techText).slice(0, 40);
      const url = lookupLineUrl([raw, name], lineLinks);
      return { name, technologies, url };
    }
    const name = stripQuotes(raw);
    const url = lookupLineUrl([raw, name], lineLinks);
    return { name, technologies: [] as string[], url };
  };

  for (const line of lines) {
    const tech = /^(?:tech(?:nologies)?|stack|tools)\s*:\s*(.+)$/i.exec(line.text);
    if (tech && current) {
      current.technologies.push(...splitSkillList(tech[1] ?? "").slice(0, 40));
      continue;
    }
    if (line.bullet) {
      if (!current) {
        const parsed = parseProjectHeader(line.text);
        current = {
          name: parsed.name,
          url: parsed.url,
          bullets: [],
          technologies: parsed.technologies,
          summary: [],
        };
        drafts.push(current);
      } else {
        current.bullets.push(clip(line.text, 1000));
      }
      continue;
    }
    // Join wrapped bullet continuation lines cleanly onto the active bullet
    // instead of starting a fake new project entry.
    if (
      current &&
      current.bullets.length > 0 &&
      looksLikeBulletContinuation(
        line,
        current.bullets[current.bullets.length - 1] ?? "",
      )
    ) {
      const idx = current.bullets.length - 1;
      current.bullets[idx] = clip(`${current.bullets[idx] ?? ""} ${line.text}`, 1000);
      continue;
    }
    const startsNew =
      !current ||
      current.bullets.length > 0 ||
      (line.startsParagraph && current.summary.length > 0) ||
      /\s*\|\s*/.test(line.text);
    if (startsNew) {
      const parsed = parseProjectHeader(line.text);
      current = {
        name: parsed.name,
        url: parsed.url,
        bullets: [],
        technologies: parsed.technologies,
        summary: [],
      };
      drafts.push(current);
    } else if (current) {
      current.summary.push(line.text);
    }
  }
  return {
    id: "imp-sec-projects",
    type: "projects",
    title: SECTION_TITLES.projects,
    visible: true,
    entries: drafts.slice(0, MAX_SECTION_ENTRIES.projects).map((draft, index) => ({
      id: `imp-prj-${index + 1}`,
      name: clip(draft.name, 200),
      ...(draft.url ? { url: draft.url } : {}),
      ...(draft.technologies.length > 0
        ? { technologies: [...new Set(draft.technologies)].slice(0, 40) }
        : {}),
      ...(draft.summary.length > 0 ? { summary: clip(draft.summary.join(" "), 2000) } : {}),
      bullets: draft.bullets.slice(0, 20),
    })),
  };
}

function buildSummarySection(lines: InputLine[]): DraftSection {
  const paragraphs: string[][] = [];
  for (const line of lines) {
    if (line.startsParagraph || paragraphs.length === 0) paragraphs.push([]);
    paragraphs[paragraphs.length - 1]!.push(line.text);
  }
  return {
    id: "imp-sec-summary",
    type: "summary",
    title: SECTION_TITLES.summary,
    visible: true,
    entries: paragraphs.slice(0, MAX_SECTION_ENTRIES.summary).map((paragraph, index) => ({
      id: `imp-sum-${index + 1}`,
      content: clip(paragraph.join(" "), 4000),
    })),
  };
}

function buildCustomSection(lines: InputLine[]): DraftSection {
  return {
    id: "imp-sec-custom",
    type: "custom",
    title: SECTION_TITLES.custom,
    visible: true,
    entries: lines.slice(0, MAX_SECTION_ENTRIES.custom).map((line, index) => ({
      id: `imp-cst-${index + 1}`,
      title: clip(line.text, 200),
      bullets: [],
    })),
  };
}

function buildSection(
  section: ParsedSection,
  warnings: ImportWarning[],
  lineLinks?: Readonly<Record<string, string>>,
): DraftSection {
  switch (section.type) {
    case "summary":
      return buildSummarySection(section.lines);
    case "experience":
      return buildExperienceSection(section.lines, warnings, lineLinks);
    case "education":
      return buildEducationSection(section.lines, warnings);
    case "skills":
      return buildSkillsSection(section.lines, warnings);
    case "projects":
      return buildProjectsSection(section.lines, lineLinks);
    case "certifications":
      return buildCertificationsSection(section.lines);
    case "publications":
      return buildPublicationsSection(section.lines);
    case "languages":
      return buildLanguagesSection(section.lines, warnings);
    case "awards":
      return buildAwardsSection(section.lines);
    case "volunteering":
      return buildVolunteeringSection(section.lines, warnings);
    default:
      return buildCustomSection(section.lines);
  }
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export function parseResumeText(text: string, options: ParseResumeTextOptions = {}): ResumeParseResult {
  const lines = toInputLines(text);
  const warnings: ImportWarning[] = [];

  if (lines.length === 0) {
    warnings.push({ code: "NO_TEXT", message: "No readable text was found. Paste your resume text or upload a different file." });
    return {
      document: { schemaVersion: CV_SCHEMA_VERSION, basics: { fullName: "", email: "", links: [] }, sections: [] },
      warnings,
      stats: { lineCount: 0, sectionsFound: 0, entriesFound: 0 },
    };
  }

  const { header, sections, skippedHeadings } = segment(lines);
  const parsedBasics = parseBasics(header, options.nameHint);
  warnings.push(...parsedBasics.warnings);

  if (skippedHeadings.length > 0) {
    warnings.push({
      code: "SECTIONS_NOT_IMPORTED",
      message: `These sections are not supported and were skipped: ${skippedHeadings.join(", ")}.`,
    });
  }

  const built: DraftSection[] = [];
  if (sections.length === 0) {
    warnings.push({
      code: "NO_SECTIONS_FOUND",
      message: "No section headings (Experience, Education, Skills, …) were recognized. Everything was placed in one block; please rebuild the sections.",
    });
    const paragraphs: string[][] = [];
    for (const line of header) {
      if (looksLikePersonName(line.text) || findEmail(line.text) || findPhone(line.text) || findUrls(line.text).length > 0) {
        continue;
      }
      if (line.startsParagraph || paragraphs.length === 0) paragraphs.push([]);
      paragraphs[paragraphs.length - 1]!.push(line.text);
    }
    built.push({
      id: "imp-sec-custom",
      type: "custom",
      title: "Imported content",
      visible: true,
      entries: paragraphs.slice(0, MAX_SECTION_ENTRIES.custom).map((paragraph, index) => ({
        id: `imp-cst-${index + 1}`,
        title: clip(paragraph.join(" ") || "Imported content", 200),
        bullets: [],
      })),
    });
  } else {
    for (const section of sections) {
      if (section.lines.length === 0) continue;
      built.push(buildSection(section, warnings, options.lineLinks));
    }
    if (!built.some((section) => section.type === "summary") && parsedBasics.summaryText.length > 0) {
      built.unshift({
        id: "imp-sec-summary",
        type: "summary",
        title: SECTION_TITLES.summary,
        visible: true,
        entries: [{ id: "imp-sum-1", content: clip(parsedBasics.summaryText.join(" "), 4000) }],
      });
    }
  }

  // Validate sections individually so one malformed entry or URL never discards
  // all other valid sections from the imported resume.
  const validatedSections: CvSection[] = [];
  let droppedInvalidEntries = 0;
  for (const rawSection of built.slice(0, 30)) {
    const direct = cvSectionSchema.safeParse(rawSection);
    if (direct.success) {
      validatedSections.push(direct.data);
      continue;
    }

    const rawEntries = Array.isArray(rawSection.entries)
      ? (rawSection.entries as Array<Record<string, unknown>>)
      : [];
    const keptEntries: Array<Record<string, unknown>> = [];
    for (const entry of rawEntries) {
      const candidateSection = { ...rawSection, entries: [entry] };
      if (cvSectionSchema.safeParse(candidateSection).success) {
        keptEntries.push(entry);
        continue;
      }
      // Retry without optional url in case an extracted URL was malformed
      if ("url" in entry) {
        const sanitized = { ...entry };
        delete sanitized.url;
        if (cvSectionSchema.safeParse({ ...rawSection, entries: [sanitized] }).success) {
          keptEntries.push(sanitized);
          continue;
        }
      }
      droppedInvalidEntries += 1;
    }

    if (keptEntries.length > 0) {
      const salvaged = cvSectionSchema.safeParse({
        ...rawSection,
        entries: keptEntries,
      });
      if (salvaged.success) {
        validatedSections.push(salvaged.data);
      }
    }
  }

  if (droppedInvalidEntries > 0) {
    warnings.push({
      code: "PARTIAL_ENTRIES_SKIPPED",
      message: `${droppedInvalidEntries} entry item(s) could not be mapped cleanly to the CV schema and were skipped.`,
    });
  }

  const draft = {
    schemaVersion: CV_SCHEMA_VERSION,
    basics: parsedBasics.basics,
    sections: validatedSections,
  } as unknown as CvDocument;

  const parsed = cvDocumentSchema.safeParse(draft);
  if (!parsed.success) {
    // Sanitize links/email if basics caused validation failure while keeping sections
    const safeBasics: CvDocument["basics"] = {
      fullName: parsedBasics.basics.fullName,
      headline: parsedBasics.basics.headline,
      email: "",
      phone: parsedBasics.basics.phone,
      location: parsedBasics.basics.location,
      links: [],
    };
    const fallbackParsed = cvDocumentSchema.safeParse({
      schemaVersion: CV_SCHEMA_VERSION,
      basics: safeBasics,
      sections: validatedSections,
    });
    warnings.push({
      code: "PARSED_DOCUMENT_INVALID",
      message:
        "Some contact details did not match the CV schema and were cleared for review.",
    });
    const fallbackDoc = fallbackParsed.success
      ? fallbackParsed.data
      : {
          schemaVersion: CV_SCHEMA_VERSION,
          basics: { fullName: "", email: "", links: [] },
          sections: [],
        };
    return {
      document: fallbackDoc,
      warnings,
      stats: {
        lineCount: lines.length,
        sectionsFound: fallbackDoc.sections.length,
        entriesFound: fallbackDoc.sections.reduce(
          (total, section) => total + section.entries.length,
          0,
        ),
      },
    };
  }

  return {
    document: parsed.data,
    warnings,
    stats: {
      lineCount: lines.length,
      sectionsFound: parsed.data.sections.length,
      entriesFound: parsed.data.sections.reduce((total, section) => total + section.entries.length, 0),
    },
  };
}

// Re-exported for extractors and tests that need date formatting.
export { formatYearMonth };
