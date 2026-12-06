import type {
  AwardEntry,
  CertificationEntry,
  CustomEntry,
  CvDateFormat,
  CvDocument,
  CvSection,
  EducationEntry,
  ExperienceEntry,
  LanguageEntry,
  ProjectEntry,
  PublicationEntry,
  SkillGroupEntry,
  SummaryEntry,
  VolunteeringEntry,
} from "./schema";

export type InlineSegment =
  | { kind: "text"; text: string }
  | { kind: "bold"; text: string }
  | { kind: "italic"; text: string }
  | { kind: "link"; text: string; href: string };

const SAFE_INLINE_HREF = /^(https?:\/\/|mailto:|tel:)[^\s()<>]+$/i;

const INLINE_TOKEN_REGEX =
  /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*/g;

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function collapseSingleLine(input: string): string {
  return input.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
}

export function escapeMarkdownPlainSegment(
  input: string,
  atLineStart = false,
): string {
  let escaped = input
    .replace(/\\/g, "\\\\")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/`/g, "\\`")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]")
    .replace(/\|/g, "\\|")
    .replace(/\*/g, "\\*")
    .replace(/_/g, "\\_");

  if (atLineStart) {
    escaped = escaped.replace(/^(\s*)([#>-]|\d+\.)/, "$1\\$2");
  }

  return escaped;
}

export function parseInlineFormatting(input: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(INLINE_TOKEN_REGEX)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      segments.push({
        kind: "text",
        text: input.slice(lastIndex, matchIndex),
      });
    }

    const [, linkLabel, linkHref, boldText, italicText] = match;

    if (linkLabel !== undefined && linkHref !== undefined) {
      const trimmedHref = linkHref.trim();
      if (SAFE_INLINE_HREF.test(trimmedHref)) {
        segments.push({
          kind: "link",
          text: linkLabel,
          href: trimmedHref,
        });
      } else {
        segments.push({
          kind: "text",
          text: match[0],
        });
      }
    } else if (boldText !== undefined) {
      segments.push({ kind: "bold", text: boldText });
    } else if (italicText !== undefined) {
      segments.push({ kind: "italic", text: italicText });
    }

    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < input.length) {
    segments.push({
      kind: "text",
      text: input.slice(lastIndex),
    });
  }

  return segments;
}

export function stripInlineFormatting(input: string): string {
  return parseInlineFormatting(input)
    .map((seg) => seg.text)
    .join("");
}

export function renderInlineMarkdown(input: string): string {
  const normalized = collapseSingleLine(input);
  const segments = parseInlineFormatting(normalized);

  return segments
    .map((seg, index) => {
      const isStart = index === 0;
      switch (seg.kind) {
        case "text":
          return escapeMarkdownPlainSegment(seg.text, isStart);
        case "bold":
          return `**${escapeMarkdownPlainSegment(seg.text, false)}**`;
        case "italic":
          return `*${escapeMarkdownPlainSegment(seg.text, false)}*`;
        case "link": {
          const safeLabel = escapeMarkdownPlainSegment(seg.text, false);
          const safeHref = seg.href.replace(/[()]/g, encodeURIComponent);
          return `[${safeLabel}](${safeHref})`;
        }
      }
    })
    .join("");
}

function escapeHeadingText(input: string): string {
  return escapeMarkdownPlainSegment(collapseSingleLine(input), false);
}

const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

const LONG_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

export function formatCvDateToken(
  raw?: string,
  format: CvDateFormat = "MMM YYYY",
): string {
  if (!raw) return "";
  const trimmed = collapseSingleLine(raw);
  if (!trimmed) return "";
  if (/^present$/i.test(trimmed)) return "Present";

  const ym = /^(\d{4})-(\d{2})$/.exec(trimmed);
  if (ym) {
    const year = ym[1] ?? "";
    const monthStr = ym[2] ?? "";
    const monthIndex = Number(monthStr) - 1;
    if (monthIndex >= 0 && monthIndex < 12) {
      if (format === "YYYY-MM") return `${year}-${monthStr}`;
      if (format === "MM/YYYY") return `${monthStr}/${year}`;
      if (format === "MMMM YYYY") return `${LONG_MONTHS[monthIndex]} ${year}`;
      return `${SHORT_MONTHS[monthIndex]} ${year}`;
    }
  }

  return trimmed;
}

export function formatDateRange(
  startDate?: string,
  endDate?: string,
  isCurrent?: boolean,
  format?: CvDateFormat,
): string {
  const start = format
    ? formatCvDateToken(startDate, format)
    : startDate
      ? collapseSingleLine(startDate)
      : "";
  const end = isCurrent
    ? "Present"
    : format
      ? formatCvDateToken(endDate, format)
      : endDate
        ? collapseSingleLine(endDate)
        : "";

  const sep = format ? " – " : " - ";
  if (start && end) return `${start}${sep}${end}`;
  if (start) return start;
  if (end) return end;
  return "";
}

export function countWords(text: string): number {
  const cleaned = stripInlineFormatting(text).trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function isSectionVisible(section: CvSection): boolean {
  return section.visible !== false;
}

function visibleEntries<T extends { hidden?: boolean }>(entries: readonly T[]): T[] {
  return entries.filter((entry) => entry.hidden !== true);
}

function renderSummaryMarkdown(entries: readonly SummaryEntry[]): string[] {
  const lines: string[] = [];
  for (const entry of visibleEntries(entries)) {
    const text = renderInlineMarkdown(entry.content);
    if (text) {
      lines.push(text, "");
    }
  }
  return lines;
}

function renderExperienceMarkdown(entries: readonly ExperienceEntry[]): string[] {
  const lines: string[] = [];
  for (const entry of visibleEntries(entries)) {
    const role = escapeHeadingText(entry.role);
    const company = escapeHeadingText(entry.company);
    const heading =
      role && company ? `${role} — ${company}` : role || company || "Role";
    lines.push(`### ${heading}`);

    const metaParts: string[] = [];
    const dates = formatDateRange(entry.startDate, entry.endDate, entry.isCurrent);
    if (dates) metaParts.push(escapeHeadingText(dates));
    if (entry.location) metaParts.push(escapeHeadingText(entry.location));
    if (entry.url && SAFE_INLINE_HREF.test(entry.url)) {
      metaParts.push(`[Link](${entry.url})`);
    }
    if (metaParts.length > 0) {
      lines.push(`*${metaParts.join(" | ")}*`);
    }

    if (entry.summary?.trim()) {
      lines.push("", renderInlineMarkdown(entry.summary));
    }

    const nonEmptyBullets = entry.bullets.filter((b) => b.trim().length > 0);
    if (nonEmptyBullets.length > 0) {
      lines.push("");
      for (const bullet of nonEmptyBullets) {
        lines.push(`- ${renderInlineMarkdown(bullet)}`);
      }
    }
    lines.push("");
  }
  return lines;
}

function renderEducationMarkdown(entries: readonly EducationEntry[]): string[] {
  const lines: string[] = [];
  for (const entry of visibleEntries(entries)) {
    const degreePart = [entry.degree, entry.field]
      .filter(Boolean)
      .map((v) => escapeHeadingText(v ?? ""))
      .join(", ");
    const inst = escapeHeadingText(entry.institution);
    const heading =
      degreePart && inst
        ? `${degreePart} — ${inst}`
        : degreePart || inst || "Education";
    lines.push(`### ${heading}`);

    const metaParts: string[] = [];
    const dates = formatDateRange(entry.startDate, entry.endDate, false);
    if (dates) metaParts.push(escapeHeadingText(dates));
    if (entry.location) metaParts.push(escapeHeadingText(entry.location));
    if (entry.gpa) metaParts.push(`GPA: ${escapeHeadingText(entry.gpa)}`);
    if (entry.honors) metaParts.push(escapeHeadingText(entry.honors));
    if (metaParts.length > 0) {
      lines.push(`*${metaParts.join(" | ")}*`);
    }

    const nonEmptyBullets = entry.bullets.filter((b) => b.trim().length > 0);
    if (nonEmptyBullets.length > 0) {
      lines.push("");
      for (const bullet of nonEmptyBullets) {
        lines.push(`- ${renderInlineMarkdown(bullet)}`);
      }
    }
    lines.push("");
  }
  return lines;
}

function renderSkillsMarkdown(entries: readonly SkillGroupEntry[]): string[] {
  const lines: string[] = [];
  for (const entry of visibleEntries(entries)) {
    const category = escapeHeadingText(entry.category);
    const items = entry.skills
      .map((s) => escapeHeadingText(s))
      .filter(Boolean)
      .join(", ");
    const prof = entry.proficiency
      ? ` (${escapeHeadingText(entry.proficiency)})`
      : "";
    if (category && items) {
      lines.push(`- **${category}${prof}:** ${items}`);
    } else if (items) {
      lines.push(`- ${items}`);
    }
  }
  if (lines.length > 0) lines.push("");
  return lines;
}

function renderProjectsMarkdown(entries: readonly ProjectEntry[]): string[] {
  const lines: string[] = [];
  for (const entry of visibleEntries(entries)) {
    const name = escapeHeadingText(entry.name);
    const role = entry.role ? ` — ${escapeHeadingText(entry.role)}` : "";
    lines.push(`### ${name || "Project"}${role}`);

    const metaParts: string[] = [];
    const dates = formatDateRange(entry.startDate, entry.endDate, false);
    if (dates) metaParts.push(escapeHeadingText(dates));
    if (entry.technologies && entry.technologies.length > 0) {
      metaParts.push(
        entry.technologies.map((t) => escapeHeadingText(t)).join(", "),
      );
    }
    if (entry.url && SAFE_INLINE_HREF.test(entry.url)) {
      metaParts.push(`[Link](${entry.url})`);
    }
    if (metaParts.length > 0) {
      lines.push(`*${metaParts.join(" | ")}*`);
    }

    if (entry.summary?.trim()) {
      lines.push("", renderInlineMarkdown(entry.summary));
    }

    const nonEmptyBullets = entry.bullets.filter((b) => b.trim().length > 0);
    if (nonEmptyBullets.length > 0) {
      lines.push("");
      for (const bullet of nonEmptyBullets) {
        lines.push(`- ${renderInlineMarkdown(bullet)}`);
      }
    }
    lines.push("");
  }
  return lines;
}

function renderCertificationsMarkdown(
  entries: readonly CertificationEntry[],
): string[] {
  const lines: string[] = [];
  for (const entry of visibleEntries(entries)) {
    const parts = [`**${escapeHeadingText(entry.name)}**`];
    if (entry.issuer) parts.push(escapeHeadingText(entry.issuer));
    if (entry.issueDate) parts.push(escapeHeadingText(entry.issueDate));
    if (entry.credentialId) {
      parts.push(`ID: ${escapeHeadingText(entry.credentialId)}`);
    }
    if (entry.url && SAFE_INLINE_HREF.test(entry.url)) {
      parts.push(`[Verify](${entry.url})`);
    }
    lines.push(`- ${parts.join(" — ")}`);
  }
  if (lines.length > 0) lines.push("");
  return lines;
}

function renderPublicationsMarkdown(
  entries: readonly PublicationEntry[],
): string[] {
  const lines: string[] = [];
  for (const entry of visibleEntries(entries)) {
    const meta = [entry.publisher, entry.date]
      .filter(Boolean)
      .map((v) => escapeHeadingText(v ?? ""))
      .join(", ");
    const link =
      entry.url && SAFE_INLINE_HREF.test(entry.url)
        ? ` ([Link](${entry.url}))`
        : "";
    lines.push(
      `- **${escapeHeadingText(entry.title)}**${meta ? ` — ${meta}` : ""}${link}`,
    );
    if (entry.summary?.trim()) {
      lines.push(`  ${renderInlineMarkdown(entry.summary)}`);
    }
  }
  if (lines.length > 0) lines.push("");
  return lines;
}

function renderLanguagesMarkdown(entries: readonly LanguageEntry[]): string[] {
  const lines: string[] = [];
  for (const entry of visibleEntries(entries)) {
    const cert = entry.certification
      ? ` (${escapeHeadingText(entry.certification)})`
      : "";
    lines.push(
      `- **${escapeHeadingText(entry.language)}:** ${entry.proficiency}${cert}`,
    );
  }
  if (lines.length > 0) lines.push("");
  return lines;
}

function renderAwardsMarkdown(entries: readonly AwardEntry[]): string[] {
  const lines: string[] = [];
  for (const entry of visibleEntries(entries)) {
    const meta = [entry.issuer, entry.date]
      .filter(Boolean)
      .map((v) => escapeHeadingText(v ?? ""))
      .join(", ");
    lines.push(
      `- **${escapeHeadingText(entry.title)}**${meta ? ` — ${meta}` : ""}`,
    );
    if (entry.summary?.trim()) {
      lines.push(`  ${renderInlineMarkdown(entry.summary)}`);
    }
  }
  if (lines.length > 0) lines.push("");
  return lines;
}

function renderVolunteeringMarkdown(
  entries: readonly VolunteeringEntry[],
): string[] {
  const lines: string[] = [];
  for (const entry of visibleEntries(entries)) {
    const heading = [entry.role, entry.organization]
      .filter(Boolean)
      .map((v) => escapeHeadingText(v))
      .join(" — ");
    lines.push(`### ${heading || "Volunteering"}`);

    const metaParts: string[] = [];
    const dates = formatDateRange(entry.startDate, entry.endDate, entry.isCurrent);
    if (dates) metaParts.push(escapeHeadingText(dates));
    if (entry.location) metaParts.push(escapeHeadingText(entry.location));
    if (metaParts.length > 0) {
      lines.push(`*${metaParts.join(" | ")}*`);
    }

    const nonEmptyBullets = entry.bullets.filter((b) => b.trim().length > 0);
    if (nonEmptyBullets.length > 0) {
      lines.push("");
      for (const bullet of nonEmptyBullets) {
        lines.push(`- ${renderInlineMarkdown(bullet)}`);
      }
    }
    lines.push("");
  }
  return lines;
}

function renderCustomMarkdown(entries: readonly CustomEntry[]): string[] {
  const lines: string[] = [];
  for (const entry of visibleEntries(entries)) {
    const heading = [entry.title, entry.subtitle]
      .filter(Boolean)
      .map((v) => escapeHeadingText(v ?? ""))
      .join(" — ");
    lines.push(`### ${heading || "Item"}`);

    const metaParts: string[] = [];
    if (entry.date) metaParts.push(escapeHeadingText(entry.date));
    if (entry.location) metaParts.push(escapeHeadingText(entry.location));
    if (entry.url && SAFE_INLINE_HREF.test(entry.url)) {
      metaParts.push(`[Link](${entry.url})`);
    }
    if (metaParts.length > 0) {
      lines.push(`*${metaParts.join(" | ")}*`);
    }

    const nonEmptyBullets = entry.bullets.filter((b) => b.trim().length > 0);
    if (nonEmptyBullets.length > 0) {
      lines.push("");
      for (const bullet of nonEmptyBullets) {
        lines.push(`- ${renderInlineMarkdown(bullet)}`);
      }
    }
    lines.push("");
  }
  return lines;
}

function renderSectionMarkdown(section: CvSection): string[] {
  const bodyLines = (() => {
    switch (section.type) {
      case "summary":
        return renderSummaryMarkdown(section.entries);
      case "experience":
        return renderExperienceMarkdown(section.entries);
      case "education":
        return renderEducationMarkdown(section.entries);
      case "skills":
        return renderSkillsMarkdown(section.entries);
      case "projects":
        return renderProjectsMarkdown(section.entries);
      case "certifications":
        return renderCertificationsMarkdown(section.entries);
      case "publications":
        return renderPublicationsMarkdown(section.entries);
      case "languages":
        return renderLanguagesMarkdown(section.entries);
      case "awards":
        return renderAwardsMarkdown(section.entries);
      case "volunteering":
        return renderVolunteeringMarkdown(section.entries);
      case "custom":
        return renderCustomMarkdown(section.entries);
    }
  })();

  if (bodyLines.length === 0) return [];
  return [`## ${escapeHeadingText(section.title)}`, "", ...bodyLines];
}

export function renderCvToMarkdown(doc: CvDocument): string {
  const lines: string[] = [];

  const name = escapeHeadingText(doc.basics.fullName || "Unnamed Candidate");
  lines.push(`# ${name}`);

  if (doc.basics.headline) {
    lines.push(`**${escapeHeadingText(doc.basics.headline)}**`);
  }

  const contactItems: string[] = [];
  if (doc.basics.email) contactItems.push(escapeHeadingText(doc.basics.email));
  if (doc.basics.phone) contactItems.push(escapeHeadingText(doc.basics.phone));
  if (doc.basics.location) {
    contactItems.push(escapeHeadingText(doc.basics.location));
  }
  for (const link of doc.basics.links) {
    if (SAFE_INLINE_HREF.test(link.url)) {
      const safeLabel = escapeHeadingText(link.label);
      const safeHref = link.url.replace(/[()]/g, encodeURIComponent);
      contactItems.push(`[${safeLabel}](${safeHref})`);
    }
  }

  if (contactItems.length > 0) {
    lines.push(contactItems.join(" | "));
  }
  lines.push("");

  for (const section of doc.sections) {
    if (!isSectionVisible(section)) continue;
    lines.push(...renderSectionMarkdown(section));
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function renderSectionPlainText(section: CvSection): string[] {
  const bodyLines: string[] = [];

  switch (section.type) {
    case "summary":
      for (const entry of visibleEntries(section.entries)) {
        const text = collapseSingleLine(stripInlineFormatting(entry.content));
        if (text) bodyLines.push(text, "");
      }
      break;
    case "experience":
      for (const entry of visibleEntries(section.entries)) {
        const header = [entry.role, entry.company]
          .map((v) => collapseSingleLine(v))
          .filter(Boolean)
          .join(" — ");
        if (header) bodyLines.push(header);
        const meta = [
          formatDateRange(entry.startDate, entry.endDate, entry.isCurrent),
          entry.location ? collapseSingleLine(entry.location) : "",
        ]
          .filter(Boolean)
          .join(" | ");
        if (meta) bodyLines.push(meta);
        if (entry.summary?.trim()) {
          bodyLines.push(collapseSingleLine(stripInlineFormatting(entry.summary)));
        }
        for (const bullet of entry.bullets) {
          const clean = collapseSingleLine(stripInlineFormatting(bullet));
          if (clean) bodyLines.push(`• ${clean}`);
        }
        bodyLines.push("");
      }
      break;
    case "education":
      for (const entry of visibleEntries(section.entries)) {
        const degreePart = [entry.degree, entry.field]
          .filter(Boolean)
          .map((v) => collapseSingleLine(v ?? ""))
          .join(", ");
        const header = [degreePart, collapseSingleLine(entry.institution)]
          .filter(Boolean)
          .join(" — ");
        if (header) bodyLines.push(header);
        const meta = [
          formatDateRange(entry.startDate, entry.endDate, false),
          entry.location ? collapseSingleLine(entry.location) : "",
          entry.gpa ? `GPA: ${collapseSingleLine(entry.gpa)}` : "",
          entry.honors ? collapseSingleLine(entry.honors) : "",
        ]
          .filter(Boolean)
          .join(" | ");
        if (meta) bodyLines.push(meta);
        for (const bullet of entry.bullets) {
          const clean = collapseSingleLine(stripInlineFormatting(bullet));
          if (clean) bodyLines.push(`• ${clean}`);
        }
        bodyLines.push("");
      }
      break;
    case "skills":
      for (const entry of visibleEntries(section.entries)) {
        const items = entry.skills.map(collapseSingleLine).filter(Boolean).join(", ");
        if (!items) continue;
        const label = collapseSingleLine(entry.category);
        const prof = entry.proficiency ? ` (${collapseSingleLine(entry.proficiency)})` : "";
        bodyLines.push(label ? `${label}${prof}: ${items}` : items);
      }
      if (bodyLines.length > 0) bodyLines.push("");
      break;
    case "projects":
      for (const entry of visibleEntries(section.entries)) {
        const header = [entry.name, entry.role]
          .filter(Boolean)
          .map((v) => collapseSingleLine(v ?? ""))
          .join(" — ");
        if (header) bodyLines.push(header);
        const meta = [
          formatDateRange(entry.startDate, entry.endDate, false),
          entry.technologies?.map(collapseSingleLine).join(", ") ?? "",
          entry.url ?? "",
        ]
          .filter(Boolean)
          .join(" | ");
        if (meta) bodyLines.push(meta);
        if (entry.summary?.trim()) {
          bodyLines.push(collapseSingleLine(stripInlineFormatting(entry.summary)));
        }
        for (const bullet of entry.bullets) {
          const clean = collapseSingleLine(stripInlineFormatting(bullet));
          if (clean) bodyLines.push(`• ${clean}`);
        }
        bodyLines.push("");
      }
      break;
    case "certifications":
      for (const entry of visibleEntries(section.entries)) {
        const parts = [
          entry.name,
          entry.issuer,
          entry.issueDate ?? "",
          entry.credentialId ? `ID: ${entry.credentialId}` : "",
        ]
          .map(collapseSingleLine)
          .filter(Boolean);
        if (parts.length > 0) bodyLines.push(`• ${parts.join(" — ")}`);
      }
      if (bodyLines.length > 0) bodyLines.push("");
      break;
    case "publications":
      for (const entry of visibleEntries(section.entries)) {
        const parts = [entry.title, entry.publisher, entry.date ?? ""]
          .map(collapseSingleLine)
          .filter(Boolean);
        if (parts.length > 0) bodyLines.push(`• ${parts.join(" — ")}`);
        if (entry.summary?.trim()) {
          bodyLines.push(`  ${collapseSingleLine(stripInlineFormatting(entry.summary))}`);
        }
      }
      if (bodyLines.length > 0) bodyLines.push("");
      break;
    case "languages":
      for (const entry of visibleEntries(section.entries)) {
        const cert = entry.certification ? ` (${collapseSingleLine(entry.certification)})` : "";
        bodyLines.push(`• ${collapseSingleLine(entry.language)}: ${entry.proficiency}${cert}`);
      }
      if (bodyLines.length > 0) bodyLines.push("");
      break;
    case "awards":
      for (const entry of visibleEntries(section.entries)) {
        const parts = [entry.title, entry.issuer, entry.date ?? ""]
          .map(collapseSingleLine)
          .filter(Boolean);
        if (parts.length > 0) bodyLines.push(`• ${parts.join(" — ")}`);
        if (entry.summary?.trim()) {
          bodyLines.push(`  ${collapseSingleLine(stripInlineFormatting(entry.summary))}`);
        }
      }
      if (bodyLines.length > 0) bodyLines.push("");
      break;
    case "volunteering":
      for (const entry of visibleEntries(section.entries)) {
        const header = [entry.role, entry.organization]
          .map(collapseSingleLine)
          .filter(Boolean)
          .join(" — ");
        if (header) bodyLines.push(header);
        const meta = [
          formatDateRange(entry.startDate, entry.endDate, entry.isCurrent),
          entry.location ? collapseSingleLine(entry.location) : "",
        ]
          .filter(Boolean)
          .join(" | ");
        if (meta) bodyLines.push(meta);
        for (const bullet of entry.bullets) {
          const clean = collapseSingleLine(stripInlineFormatting(bullet));
          if (clean) bodyLines.push(`• ${clean}`);
        }
        bodyLines.push("");
      }
      break;
    case "custom":
      for (const entry of visibleEntries(section.entries)) {
        const header = [entry.title, entry.subtitle ?? ""]
          .map(collapseSingleLine)
          .filter(Boolean)
          .join(" — ");
        if (header) bodyLines.push(header);
        const meta = [entry.date ?? "", entry.location ?? ""]
          .map(collapseSingleLine)
          .filter(Boolean)
          .join(" | ");
        if (meta) bodyLines.push(meta);
        for (const bullet of entry.bullets) {
          const clean = collapseSingleLine(stripInlineFormatting(bullet));
          if (clean) bodyLines.push(`• ${clean}`);
        }
        bodyLines.push("");
      }
      break;
  }

  if (bodyLines.length === 0) return [];
  return [collapseSingleLine(section.title).toUpperCase(), ...bodyLines];
}

export function renderCvToPlainText(doc: CvDocument): string {
  const lines: string[] = [];

  const name = collapseSingleLine(doc.basics.fullName || "Unnamed Candidate");
  lines.push(name);

  if (doc.basics.headline) {
    lines.push(collapseSingleLine(doc.basics.headline));
  }

  const contactItems: string[] = [];
  if (doc.basics.email) contactItems.push(collapseSingleLine(doc.basics.email));
  if (doc.basics.phone) contactItems.push(collapseSingleLine(doc.basics.phone));
  if (doc.basics.location) {
    contactItems.push(collapseSingleLine(doc.basics.location));
  }
  for (const link of doc.basics.links) {
    contactItems.push(`${collapseSingleLine(link.label)}: ${link.url}`);
  }
  if (contactItems.length > 0) {
    lines.push(contactItems.join(" | "));
  }
  lines.push("");

  for (const section of doc.sections) {
    if (!isSectionVisible(section)) continue;
    lines.push(...renderSectionPlainText(section));
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
