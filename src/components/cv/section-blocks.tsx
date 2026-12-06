import { formatDateRange } from "@/lib/cv/render-text";
import type {
  AwardEntry,
  CertificationEntry,
  CustomEntry,
  CvBasics,
  CvSection,
  EducationEntry,
  ExperienceEntry,
  LanguageEntry,
  ProjectEntry,
  PublicationEntry,
  SkillGroupEntry,
  SummaryEntry,
  VolunteeringEntry,
} from "@/lib/cv/schema";
import type { TemplateDefaultStyle } from "@/lib/cv/templates";
import { CvInlineText } from "./inline-text";

const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

function formatAcademicDateToken(raw?: string): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  const ym = /^(\d{4})-(\d{2})$/.exec(trimmed);
  if (ym) {
    const monthIndex = Number(ym[2]) - 1;
    const month = SHORT_MONTHS[monthIndex];
    if (month) return `${month} ${ym[1]}`;
  }
  return trimmed;
}

function formatAcademicDateRange(
  startDate?: string,
  endDate?: string,
  isCurrent?: boolean,
): string {
  const start = formatAcademicDateToken(startDate);
  const end = isCurrent ? "Present" : formatAcademicDateToken(endDate);
  if (start && end) return `${start} – ${end}`;
  return start || end;
}

function formatGpaText(gpa: string): string {
  const trimmed = gpa.trim();
  if (/^(?:C?GPA)\b/i.test(trimmed)) return trimmed;
  return `GPA: ${trimmed}`;
}

function formatAcademicLinkLabel(label: string, url: string): string {
  const cleanUrl = url
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/+$/, "");
  if (
    /^(linkedin|github|gitlab|portfolio|website|blog|x|research)$/i.test(
      label.trim(),
    ) &&
    cleanUrl
  ) {
    return cleanUrl;
  }
  return label;
}

function ExternalLinkArrow() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 12 12"
      className="ml-1 inline-block h-[0.75em] w-[0.75em] align-baseline text-slate-600"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
    >
      <path d="M5 2H2v8h8V7" />
      <path d="M7 2h3v3" />
      <path d="M6 6l4-4" />
    </svg>
  );
}

export interface CvHeaderProps {
  basics: CvBasics;
  style: TemplateDefaultStyle;
  compact?: boolean;
}

export function CvHeader({ basics, style, compact = false }: CvHeaderProps) {
  const centered = style.headerAlignment === "center" && !compact;
  const isAcademic = style.entryStyle === "academic";
  const contactParts: Array<{ label: string; href?: string }> = [];

  if (isAcademic) {
    if (basics.location) {
      contactParts.push({ label: basics.location });
    }
    if (basics.email) {
      contactParts.push({
        label: basics.email,
        href: `mailto:${basics.email}`,
      });
    }
    if (basics.phone) {
      contactParts.push({ label: basics.phone });
    }
    for (const link of basics.links) {
      contactParts.push({
        label: formatAcademicLinkLabel(link.label, link.url),
        href: link.url,
      });
    }
  } else {
    if (basics.email) {
      contactParts.push({
        label: basics.email,
        href: `mailto:${basics.email}`,
      });
    }
    if (basics.phone) {
      contactParts.push({ label: basics.phone });
    }
    if (basics.location) {
      contactParts.push({ label: basics.location });
    }
    for (const link of basics.links) {
      contactParts.push({ label: link.label, href: link.url });
    }
  }

  return (
    <header
      className={`cv-header break-inside-avoid ${centered ? "text-center" : "text-left"}`}
    >
      <h1
        className="font-bold tracking-tight"
        style={{
          fontFamily: "var(--cv-font-heading)",
          fontSize: compact ? "1.55em" : isAcademic ? "1.95em" : "1.85em",
          lineHeight: 1.15,
          color: "var(--cv-accent)",
        }}
      >
        {basics.fullName || "Unnamed Candidate"}
      </h1>

      {basics.headline ? (
        <p
          className={
            isAcademic
              ? "mt-1 font-normal tracking-[0.02em] text-slate-900"
              : "mt-1 font-medium text-slate-700"
          }
          style={{ fontSize: isAcademic ? "1.1em" : "1.08em", lineHeight: 1.3 }}
        >
          {basics.headline}
        </p>
      ) : null}

      {contactParts.length > 0 ? (
        <div
          className={`mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 ${
            isAcademic ? "text-slate-800" : "text-slate-600"
          } ${centered ? "justify-center" : "justify-start"}`}
          style={{ fontSize: isAcademic ? "0.92em" : "0.9em" }}
        >
          {contactParts.map((item, idx) => (
            <span key={idx} className="inline-flex items-center gap-2.5">
              {idx > 0 ? (
                <span
                  aria-hidden="true"
                  className={isAcademic ? "text-slate-400" : "text-slate-300"}
                >
                  {isAcademic ? "|" : "•"}
                </span>
              ) : null}
              {item.href ? (
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {item.label}
                </a>
              ) : (
                <span>{item.label}</span>
              )}
            </span>
          ))}
        </div>
      ) : null}
    </header>
  );
}

export interface CvSectionHeadingProps {
  title: string;
  style: TemplateDefaultStyle;
}

export function CvSectionHeading({ title, style }: CvSectionHeadingProps) {
  const caseTransform =
    style.headingCase === "uppercase"
      ? ("uppercase" as const)
      : style.headingCase === "capitalize"
        ? ("none" as const)
        : undefined;

  const baseStyle = {
    fontFamily: "var(--cv-font-heading)",
    ...(caseTransform ? { textTransform: caseTransform } : {}),
  };

  switch (style.headingStyle) {
    case "underline":
      return (
        <h2
          className="cv-section-heading mb-2 border-b pb-1 font-semibold tracking-tight"
          style={{
            ...baseStyle,
            fontSize: "1.12em",
            color: "var(--cv-accent)",
            borderColor: "color-mix(in srgb, var(--cv-accent) 28%, transparent)",
          }}
        >
          {title}
        </h2>
      );
    case "uppercase-subtle":
      return (
        <h2
          className="cv-section-heading mb-2 border-b border-slate-200 pb-1 font-bold uppercase tracking-wider"
          style={{
            ...baseStyle,
            fontSize: "0.92em",
            color: "var(--cv-accent)",
          }}
        >
          {title}
        </h2>
      );
    case "accent-bar":
      return (
        <h2
          className="cv-section-heading mb-2 flex items-center gap-2 font-bold tracking-tight"
          style={{
            ...baseStyle,
            fontSize: "1.1em",
            color: "#0f172a",
          }}
        >
          <span
            aria-hidden="true"
            className="inline-block h-3.5 w-1 rounded-xs"
            style={{ backgroundColor: "var(--cv-accent)" }}
          />
          <span>{title}</span>
        </h2>
      );
    case "minimal":
      return (
        <h2
          className="cv-section-heading mb-1.5 font-bold uppercase tracking-wide"
          style={{
            ...baseStyle,
            fontSize: "0.95em",
            color: "var(--cv-accent)",
          }}
        >
          {title}
        </h2>
      );
    case "academic-rule":
      return (
        <h2
          className="cv-section-heading mb-2.5 border-b-[1.5px] pb-1 font-bold uppercase tracking-[0.04em]"
          style={{
            ...baseStyle,
            fontSize: "1.06em",
            color: "var(--cv-accent)",
            borderColor: "var(--cv-accent)",
          }}
        >
          {title}
        </h2>
      );
  }
}

function EntryBullets({ bullets }: { bullets: readonly string[] }) {
  const nonEmpty = bullets.filter((b) => b.trim().length > 0);
  if (nonEmpty.length === 0) return null;

  return (
    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-800">
      {nonEmpty.map((bullet, idx) => (
        <li key={idx} className="leading-[var(--cv-line-height)]">
          <CvInlineText text={bullet} accentLinks />
        </li>
      ))}
    </ul>
  );
}

function renderSummaryEntry(entry: SummaryEntry) {
  if (!entry.content.trim()) return null;
  return (
    <div
      data-cv-entry-id={entry.id}
      className="cv-entry-block break-inside-avoid text-slate-800"
    >
      <p className="leading-[var(--cv-line-height)]">
        <CvInlineText text={entry.content} accentLinks />
      </p>
    </div>
  );
}

function renderExperienceEntry(
  entry: ExperienceEntry,
  isAcademic = false,
) {
  if (isAcademic) {
    const dates = formatAcademicDateRange(
      entry.startDate,
      entry.endDate,
      entry.isCurrent,
    );
    return (
      <div
        data-cv-entry-id={entry.id}
        className="cv-entry-block break-inside-avoid"
      >
        <div className="flex items-start justify-between gap-x-6">
          <div className="min-w-0 flex-1">
            <div className="text-slate-950">
              <span className="font-bold">{entry.role}</span>
              {entry.company ? (
                <>
                  {entry.role ? <span className="font-bold">, </span> : null}
                  {entry.url ? (
                    <a
                      href={entry.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="italic hover:underline"
                    >
                      {entry.company}
                      <ExternalLinkArrow />
                    </a>
                  ) : (
                    <span className="italic">{entry.company}</span>
                  )}
                </>
              ) : null}
            </div>

            {entry.summary?.trim() ? (
              <p className="mt-0.5 text-slate-800">
                <CvInlineText text={entry.summary} accentLinks />
              </p>
            ) : null}

            <EntryBullets bullets={entry.bullets} />
          </div>

          {dates || entry.location ? (
            <div
              className="shrink-0 text-right text-slate-900"
              style={{ fontSize: "0.95em" }}
            >
              {dates ? <div>{dates}</div> : null}
              {entry.location ? (
                <div className="mt-0.5">{entry.location}</div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  const dates = formatDateRange(entry.startDate, entry.endDate, entry.isCurrent);
  return (
    <div
      data-cv-entry-id={entry.id}
      className="cv-entry-block break-inside-avoid"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <div className="font-semibold text-slate-900">
          <span>{entry.role}</span>
          {entry.company ? (
            <span className="font-normal text-slate-700">
              {" "}
              —{" "}
              {entry.url ? (
                <a
                  href={entry.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-slate-300 underline-offset-2"
                >
                  {entry.company}
                </a>
              ) : (
                entry.company
              )}
            </span>
          ) : null}
        </div>
        {dates || entry.location ? (
          <div
            className="text-slate-600"
            style={{ fontSize: "0.9em" }}
          >
            {[dates, entry.location].filter(Boolean).join(" · ")}
          </div>
        ) : null}
      </div>

      {entry.summary?.trim() ? (
        <p className="mt-0.5 text-slate-700">
          <CvInlineText text={entry.summary} accentLinks />
        </p>
      ) : null}

      <EntryBullets bullets={entry.bullets} />
    </div>
  );
}

function renderEducationEntry(
  entry: EducationEntry,
  isAcademic = false,
) {
  if (isAcademic) {
    const dates = formatAcademicDateRange(entry.startDate, entry.endDate, false);
    const degreeLabel =
      entry.degree && entry.field
        ? /\bin\b/i.test(entry.degree)
          ? `${entry.degree} ${entry.field}`
          : `${entry.degree} in ${entry.field}`
        : entry.degree || entry.field || "";

    return (
      <div
        data-cv-entry-id={entry.id}
        className="cv-entry-block break-inside-avoid"
      >
        <div className="flex items-start justify-between gap-x-6">
          <div className="min-w-0 flex-1">
            <div className="text-slate-950">
              <span className="font-bold">
                {degreeLabel || entry.institution}
              </span>
              {degreeLabel && entry.institution ? (
                <>
                  <span className="font-bold">, </span>
                  <span className="italic">{entry.institution}</span>
                </>
              ) : null}
            </div>

            {entry.gpa || entry.honors ? (
              <p
                className="mt-0.5 pl-2 font-semibold italic text-slate-900"
                style={{ fontSize: "0.94em" }}
              >
                {[entry.gpa ? formatGpaText(entry.gpa) : "", entry.honors ?? ""]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}

            <EntryBullets bullets={entry.bullets} />
          </div>

          {dates || entry.location ? (
            <div
              className="shrink-0 text-right text-slate-900"
              style={{ fontSize: "0.95em" }}
            >
              {dates ? <div>{dates}</div> : null}
              {entry.location ? (
                <div className="mt-0.5">{entry.location}</div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  const dates = formatDateRange(entry.startDate, entry.endDate, false);
  const degreeTitle = [entry.degree, entry.field].filter(Boolean).join(", ");

  return (
    <div
      data-cv-entry-id={entry.id}
      className="cv-entry-block break-inside-avoid"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <div className="font-semibold text-slate-900">
          <span>{degreeTitle || entry.institution}</span>
          {degreeTitle && entry.institution ? (
            <span className="font-normal text-slate-700">
              {" "}
              — {entry.institution}
            </span>
          ) : null}
        </div>
        {dates || entry.location ? (
          <div className="text-slate-600" style={{ fontSize: "0.9em" }}>
            {[dates, entry.location].filter(Boolean).join(" · ")}
          </div>
        ) : null}
      </div>

      {entry.gpa || entry.honors ? (
        <p className="mt-0.5 text-slate-700" style={{ fontSize: "0.92em" }}>
          {[entry.gpa ? formatGpaText(entry.gpa) : "", entry.honors ?? ""]
            .filter(Boolean)
            .join(" · ")}
        </p>
      ) : null}

      <EntryBullets bullets={entry.bullets} />
    </div>
  );
}

function renderSkillEntry(entry: SkillGroupEntry, isAcademic = false) {
  if (entry.skills.length === 0) return null;
  return (
    <div
      data-cv-entry-id={entry.id}
      className={`cv-entry-block break-inside-avoid ${
        isAcademic ? "text-slate-900" : "text-slate-800"
      }`}
    >
      {entry.category ? (
        <span className={isAcademic ? "font-bold text-slate-950" : "font-semibold text-slate-900"}>
          {entry.category}
          {entry.proficiency ? ` (${entry.proficiency})` : ""}:{" "}
        </span>
      ) : null}
      <span>{entry.skills.join(", ")}</span>
    </div>
  );
}

function renderProjectEntry(entry: ProjectEntry, isAcademic = false) {
  if (isAcademic) {
    const dates = formatAcademicDateRange(entry.startDate, entry.endDate, false);
    const techLine =
      entry.technologies && entry.technologies.length > 0
        ? entry.technologies.join(", ")
        : "";
    const titleContent = (
      <>
        <span className="font-bold">{entry.name}</span>
        {techLine ? (
          <>
            <span className="mx-1.5 font-normal text-slate-500">|</span>
            <span className="font-bold">{techLine}</span>
          </>
        ) : null}
        {entry.role ? (
          <span className="font-normal italic text-slate-800">
            {" "}
            — {entry.role}
          </span>
        ) : null}
      </>
    );

    return (
      <div
        data-cv-entry-id={entry.id}
        className="cv-entry-block break-inside-avoid"
      >
        <div className="flex items-start justify-between gap-x-6">
          <div className="min-w-0 flex-1 text-slate-950">
            {entry.url ? (
              <a
                href={entry.url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                {titleContent}
                <ExternalLinkArrow />
              </a>
            ) : (
              titleContent
            )}
          </div>
          {dates ? (
            <div
              className="shrink-0 text-right text-slate-900"
              style={{ fontSize: "0.95em" }}
            >
              {dates}
            </div>
          ) : null}
        </div>

        {entry.summary?.trim() ? (
          <p className="mt-0.5 text-slate-800">
            <CvInlineText text={entry.summary} accentLinks />
          </p>
        ) : null}

        <EntryBullets bullets={entry.bullets} />
      </div>
    );
  }

  const dates = formatDateRange(entry.startDate, entry.endDate, false);
  return (
    <div
      data-cv-entry-id={entry.id}
      className="cv-entry-block break-inside-avoid"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <div className="font-semibold text-slate-900">
          {entry.url ? (
            <a
              href={entry.url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-slate-300 underline-offset-2"
            >
              {entry.name}
            </a>
          ) : (
            <span>{entry.name}</span>
          )}
          {entry.role ? (
            <span className="font-normal text-slate-700"> — {entry.role}</span>
          ) : null}
        </div>
        {dates ? (
          <div className="text-slate-600" style={{ fontSize: "0.9em" }}>
            {dates}
          </div>
        ) : null}
      </div>

      {entry.technologies && entry.technologies.length > 0 ? (
        <p className="mt-0.5 text-slate-600" style={{ fontSize: "0.9em" }}>
          {entry.technologies.join(", ")}
        </p>
      ) : null}

      {entry.summary?.trim() ? (
        <p className="mt-0.5 text-slate-700">
          <CvInlineText text={entry.summary} accentLinks />
        </p>
      ) : null}

      <EntryBullets bullets={entry.bullets} />
    </div>
  );
}

function renderCertificationEntry(entry: CertificationEntry) {
  const meta = [
    entry.issuer,
    entry.issueDate ?? "",
    entry.credentialId ? `ID: ${entry.credentialId}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      data-cv-entry-id={entry.id}
      className="cv-entry-block break-inside-avoid text-slate-800"
    >
      <span className="font-semibold text-slate-900">
        {entry.url ? (
          <a
            href={entry.url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-slate-300 underline-offset-2"
          >
            {entry.name}
          </a>
        ) : (
          entry.name
        )}
      </span>
      {meta ? <span className="text-slate-600"> — {meta}</span> : null}
    </div>
  );
}

function renderPublicationEntry(entry: PublicationEntry) {
  const meta = [entry.publisher, entry.date ?? ""].filter(Boolean).join(", ");
  return (
    <div
      data-cv-entry-id={entry.id}
      className="cv-entry-block break-inside-avoid text-slate-800"
    >
      <div>
        <span className="font-semibold text-slate-900">
          {entry.url ? (
            <a
              href={entry.url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-slate-300 underline-offset-2"
            >
              {entry.title}
            </a>
          ) : (
            entry.title
          )}
        </span>
        {meta ? <span className="text-slate-600"> — {meta}</span> : null}
      </div>
      {entry.authors && entry.authors.length > 0 ? (
        <p className="text-slate-600" style={{ fontSize: "0.9em" }}>
          {entry.authors.join(", ")}
        </p>
      ) : null}
      {entry.summary?.trim() ? (
        <p className="mt-0.5 text-slate-700">
          <CvInlineText text={entry.summary} accentLinks />
        </p>
      ) : null}
    </div>
  );
}

function renderLanguageEntry(entry: LanguageEntry) {
  return (
    <div
      data-cv-entry-id={entry.id}
      className="cv-entry-block break-inside-avoid text-slate-800"
    >
      <span className="font-semibold text-slate-900">{entry.language}</span>
      <span className="text-slate-600">
        {" "}
        — {entry.proficiency}
        {entry.certification ? ` (${entry.certification})` : ""}
      </span>
    </div>
  );
}

function renderAwardEntry(entry: AwardEntry) {
  const meta = [entry.issuer, entry.date ?? ""].filter(Boolean).join(", ");
  return (
    <div
      data-cv-entry-id={entry.id}
      className="cv-entry-block break-inside-avoid text-slate-800"
    >
      <div>
        <span className="font-semibold text-slate-900">{entry.title}</span>
        {meta ? <span className="text-slate-600"> — {meta}</span> : null}
      </div>
      {entry.summary?.trim() ? (
        <p className="mt-0.5 text-slate-700">
          <CvInlineText text={entry.summary} accentLinks />
        </p>
      ) : null}
    </div>
  );
}

function renderVolunteeringEntry(entry: VolunteeringEntry) {
  const dates = formatDateRange(entry.startDate, entry.endDate, entry.isCurrent);
  return (
    <div
      data-cv-entry-id={entry.id}
      className="cv-entry-block break-inside-avoid"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <div className="font-semibold text-slate-900">
          <span>{entry.role}</span>
          {entry.organization ? (
            <span className="font-normal text-slate-700">
              {" "}
              — {entry.organization}
            </span>
          ) : null}
        </div>
        {dates || entry.location ? (
          <div className="text-slate-600" style={{ fontSize: "0.9em" }}>
            {[dates, entry.location].filter(Boolean).join(" · ")}
          </div>
        ) : null}
      </div>
      <EntryBullets bullets={entry.bullets} />
    </div>
  );
}

function renderCustomEntry(entry: CustomEntry) {
  return (
    <div
      data-cv-entry-id={entry.id}
      className="cv-entry-block break-inside-avoid"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <div className="font-semibold text-slate-900">
          {entry.url ? (
            <a
              href={entry.url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-slate-300 underline-offset-2"
            >
              {entry.title}
            </a>
          ) : (
            <span>{entry.title}</span>
          )}
          {entry.subtitle ? (
            <span className="font-normal text-slate-700">
              {" "}
              — {entry.subtitle}
            </span>
          ) : null}
        </div>
        {entry.date || entry.location ? (
          <div className="text-slate-600" style={{ fontSize: "0.9em" }}>
            {[entry.date, entry.location].filter(Boolean).join(" · ")}
          </div>
        ) : null}
      </div>
      <EntryBullets bullets={entry.bullets} />
    </div>
  );
}

export function renderVisibleSectionEntries(
  section: CvSection,
  style?: TemplateDefaultStyle,
): Array<{ id: string; node: React.ReactNode }> {
  const items: Array<{ id: string; node: React.ReactNode }> = [];
  const isAcademic = style?.entryStyle === "academic";

  switch (section.type) {
    case "summary":
      for (const entry of section.entries) {
        if (entry.hidden) continue;
        const node = renderSummaryEntry(entry);
        if (node) items.push({ id: entry.id, node });
      }
      break;
    case "experience":
      for (const entry of section.entries) {
        if (!entry.hidden) {
          items.push({
            id: entry.id,
            node: renderExperienceEntry(entry, isAcademic),
          });
        }
      }
      break;
    case "education":
      for (const entry of section.entries) {
        if (!entry.hidden) {
          items.push({
            id: entry.id,
            node: renderEducationEntry(entry, isAcademic),
          });
        }
      }
      break;
    case "skills":
      for (const entry of section.entries) {
        if (entry.hidden) continue;
        const node = renderSkillEntry(entry, isAcademic);
        if (node) items.push({ id: entry.id, node });
      }
      break;
    case "projects":
      for (const entry of section.entries) {
        if (!entry.hidden) {
          items.push({
            id: entry.id,
            node: renderProjectEntry(entry, isAcademic),
          });
        }
      }
      break;
    case "certifications":
      for (const entry of section.entries) {
        if (!entry.hidden) {
          items.push({ id: entry.id, node: renderCertificationEntry(entry) });
        }
      }
      break;
    case "publications":
      for (const entry of section.entries) {
        if (!entry.hidden) items.push({ id: entry.id, node: renderPublicationEntry(entry) });
      }
      break;
    case "languages":
      for (const entry of section.entries) {
        if (!entry.hidden) items.push({ id: entry.id, node: renderLanguageEntry(entry) });
      }
      break;
    case "awards":
      for (const entry of section.entries) {
        if (!entry.hidden) items.push({ id: entry.id, node: renderAwardEntry(entry) });
      }
      break;
    case "volunteering":
      for (const entry of section.entries) {
        if (!entry.hidden) {
          items.push({ id: entry.id, node: renderVolunteeringEntry(entry) });
        }
      }
      break;
    case "custom":
      for (const entry of section.entries) {
        if (!entry.hidden) items.push({ id: entry.id, node: renderCustomEntry(entry) });
      }
      break;
  }

  return items;
}

export interface CvSectionViewProps {
  section: CvSection;
  style: TemplateDefaultStyle;
}

export function CvSectionView({ section, style }: CvSectionViewProps) {
  if (section.visible === false) return null;
  const entries = renderVisibleSectionEntries(section, style);
  if (entries.length === 0) return null;
  const isCompactList =
    style.entryStyle === "academic" && section.type === "skills";

  const [first, ...rest] = entries;

  return (
    <section data-cv-section-id={section.id} className="cv-section">
      {first ? (
        <div className="cv-heading-first-entry break-inside-avoid">
          <CvSectionHeading title={section.title} style={style} />
          {first.node}
        </div>
      ) : null}
      {rest.length > 0 ? (
        <div
          className={
            isCompactList ? "mt-1.5 space-y-1.5" : "mt-2.5 space-y-2.5"
          }
        >
          {rest.map((item) => (
            <div key={item.id}>{item.node}</div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
