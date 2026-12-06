import { formatCvDateToken, formatDateRange } from "@/lib/cv/render-text";
import type {
  AwardEntry,
  CertificationEntry,
  CustomEntry,
  CvBasics,
  CvSection,
  CvSectionType,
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

function formatEntryDates(
  startDate?: string,
  endDate?: string,
  isCurrent?: boolean,
  style?: TemplateDefaultStyle,
): string {
  const effectiveFormat =
    style?.dateFormat ??
    (style?.entryStyle === "academic" ? "MMM YYYY" : undefined);
  return formatDateRange(startDate, endDate, isCurrent, effectiveFormat);
}

function formatSingleDate(
  raw?: string,
  style?: TemplateDefaultStyle,
): string {
  if (!raw) return "";
  if (style?.dateFormat) {
    return formatCvDateToken(raw, style.dateFormat);
  }
  return raw;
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
      className="ml-1 inline-block h-[0.75em] w-[0.75em] align-baseline opacity-70"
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

function SectionHeadingGlyph({ type }: { type?: CvSectionType }) {
  switch (type) {
    case "experience":
      return (
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-[0.95em] w-[0.95em] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4">
          <rect x="2" y="5" width="12" height="9" rx="1.5" />
          <path d="M5.5 5V3.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V5" />
        </svg>
      );
    case "education":
      return (
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-[0.95em] w-[0.95em] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4">
          <path d="M1.5 6.5 8 3l6.5 3.5L8 10 1.5 6.5Z" />
          <path d="M4 8v3.5c0 1 1.8 2 4 2s4-1 4-2V8" />
        </svg>
      );
    case "projects":
      return (
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-[0.95em] w-[0.95em] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4">
          <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h3l1.5 1.5h4.5A1.5 1.5 0 0 1 14 6v6a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 12V4.5Z" />
        </svg>
      );
    case "skills":
      return (
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-[0.95em] w-[0.95em] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4">
          <path d="M8 2v12M2 8h12M3.8 3.8l8.4 8.4M12.2 3.8l-8.4 8.4" />
        </svg>
      );
    default:
      return (
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-[0.95em] w-[0.95em] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4">
          <circle cx="8" cy="8" r="5" />
          <path d="M8 5.5v5M5.5 8h5" />
        </svg>
      );
  }
}

function getLinkClasses(style?: TemplateDefaultStyle, defaultUnderline = true) {
  const showUnderline = style?.linkUnderline ?? defaultUnderline;
  return showUnderline ? "underline decoration-slate-300 underline-offset-2" : "hover:underline";
}

function getLinkStyle(style?: TemplateDefaultStyle) {
  const accentLinks = style?.linkAccentColor ?? style?.accentTargets?.links ?? false;
  return accentLinks ? { color: "var(--cv-accent)" } : undefined;
}

function getSubtitleClass(style?: TemplateDefaultStyle, defaultClass = "italic") {
  if (!style?.subtitleStyle) return defaultClass;
  if (style.subtitleStyle === "bold") return "font-semibold";
  if (style.subtitleStyle === "italic") return "italic";
  return "font-normal not-italic";
}

export interface CvHeaderProps {
  basics: CvBasics;
  style: TemplateDefaultStyle;
  compact?: boolean;
}

export function CvHeader({ basics, style, compact = false }: CvHeaderProps) {
  const centered = style.headerAlignment === "center" && !compact;
  const isAcademic = style.entryStyle === "academic";
  const showPhoto = Boolean(style.showPhoto && basics.photoUrl);
  const photoSize = style.photoSizePx ?? 68;
  const photoShapeClass =
    style.photoShape === "square"
      ? "rounded-none"
      : style.photoShape === "rounded"
        ? "rounded-lg"
        : "rounded-full";

  const contactParts: Array<{ label: string; href?: string; kind?: string }> = [];

  if (isAcademic) {
    if (basics.location) {
      contactParts.push({ label: basics.location, kind: "location" });
    }
    if (basics.email) {
      contactParts.push({
        label: basics.email,
        href: `mailto:${basics.email}`,
        kind: "email",
      });
    }
    if (basics.phone) {
      contactParts.push({ label: basics.phone, kind: "phone" });
    }
    for (const link of basics.links) {
      contactParts.push({
        label: formatAcademicLinkLabel(link.label, link.url),
        href: link.url,
        kind: "link",
      });
    }
  } else {
    if (basics.email) {
      contactParts.push({
        label: basics.email,
        href: `mailto:${basics.email}`,
        kind: "email",
      });
    }
    if (basics.phone) {
      contactParts.push({ label: basics.phone, kind: "phone" });
    }
    if (basics.location) {
      contactParts.push({ label: basics.location, kind: "location" });
    }
    for (const link of basics.links) {
      contactParts.push({ label: link.label, href: link.url, kind: "link" });
    }
  }

  if (basics.extraDetails) {
    for (const detail of basics.extraDetails) {
      if (detail.value.trim()) {
        contactParts.push({
          label: `${detail.label}: ${detail.value}`,
          kind: "extra",
        });
      }
    }
  }

  const sepMode = style.headerSeparator ?? (isAcademic ? "pipe" : "bullet");
  const nameUsesAccent = style.accentTargets?.name ?? true;
  const headlineUsesAccent = style.accentTargets?.headline ?? false;
  const nameWeightClass = style.nameBold === false ? "font-semibold" : "font-bold";

  const textBlock = (
    <div className="min-w-0 flex-1">
      <h1
        className={`${nameWeightClass} tracking-tight`}
        style={{
          fontFamily: "var(--cv-font-heading)",
          fontSize: `var(--cv-name-size, ${compact ? "1.55em" : isAcademic ? "1.95em" : "1.85em"})`,
          lineHeight: 1.15,
          color: nameUsesAccent ? "var(--cv-accent)" : "#0f172a",
        }}
      >
        {basics.fullName || "Unnamed Candidate"}
      </h1>

      {basics.headline ? (
        <p
          className={`mt-1 ${
            style.headlineItalic ? "italic " : ""
          }${
            isAcademic
              ? "font-normal tracking-[0.02em] text-slate-900"
              : "font-medium text-slate-700"
          }`}
          style={{
            fontSize: `var(--cv-headline-size, ${isAcademic ? "1.1em" : "1.08em"})`,
            lineHeight: 1.3,
            ...(headlineUsesAccent ? { color: "var(--cv-accent)" } : {}),
          }}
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
            <span key={idx} className="inline-flex items-center gap-2">
              {idx > 0 && sepMode !== "icons" ? (
                <span
                  aria-hidden="true"
                  className={isAcademic ? "text-slate-400" : "text-slate-300"}
                >
                  {sepMode === "pipe" ? "|" : "•"}
                </span>
              ) : null}
              {item.href ? (
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={getLinkClasses(style, false)}
                  style={getLinkStyle(style)}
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
    </div>
  );

  return (
    <header
      className={`cv-header break-inside-avoid ${centered ? "text-center" : "text-left"}`}
    >
      {showPhoto ? (
        <div
          className={`flex items-center gap-4 ${
            centered ? "flex-col justify-center" : "flex-row justify-between"
          }`}
        >
          {centered ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={basics.photoUrl}
                alt={basics.fullName || "Profile photo"}
                className={`shrink-0 object-cover ring-1 ring-slate-200 ${photoShapeClass} ${
                  style.photoGrayscale ? "grayscale" : ""
                }`}
                style={{ width: `${photoSize}px`, height: `${photoSize}px` }}
              />
              {textBlock}
            </>
          ) : (
            <>
              {textBlock}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={basics.photoUrl}
                alt={basics.fullName || "Profile photo"}
                className={`shrink-0 object-cover ring-1 ring-slate-200 ${photoShapeClass} ${
                  style.photoGrayscale ? "grayscale" : ""
                }`}
                style={{ width: `${photoSize}px`, height: `${photoSize}px` }}
              />
            </>
          )}
        </div>
      ) : (
        textBlock
      )}
    </header>
  );
}

export interface CvSectionHeadingProps {
  title: string;
  sectionType?: CvSectionType;
  style: TemplateDefaultStyle;
}

export function CvSectionHeading({
  title,
  sectionType,
  style,
}: CvSectionHeadingProps) {
  const caseTransform =
    style.headingCase === "uppercase"
      ? ("uppercase" as const)
      : style.headingCase === "capitalize"
        ? ("none" as const)
        : undefined;

  const headingAccent = style.accentTargets?.headings ?? true;
  const lineAccent = style.accentTargets?.headingLines ?? true;
  const headingColor = headingAccent ? "var(--cv-accent)" : "#0f172a";
  const lineColor = lineAccent ? "var(--cv-accent)" : "#cbd5e1";
  const showIcon = style.headingIcons === "outline";

  const baseStyle = {
    fontFamily: "var(--cv-font-heading)",
    ...(caseTransform ? { textTransform: caseTransform } : {}),
  };

  const titleNode = showIcon ? (
    <span className="inline-flex items-center gap-1.5">
      <SectionHeadingGlyph type={sectionType} />
      <span>{title}</span>
    </span>
  ) : (
    title
  );

  switch (style.headingStyle) {
    case "underline":
      return (
        <h2
          className="cv-section-heading mb-2 border-b pb-1 font-semibold tracking-tight"
          style={{
            ...baseStyle,
            fontSize: "var(--cv-heading-size, 1.12em)",
            color: headingColor,
            borderColor: lineAccent
              ? "color-mix(in srgb, var(--cv-accent) 28%, transparent)"
              : "#e2e8f0",
          }}
        >
          {titleNode}
        </h2>
      );
    case "uppercase-subtle":
      return (
        <h2
          className="cv-section-heading mb-2 border-b border-slate-200 pb-1 font-bold uppercase tracking-wider"
          style={{
            ...baseStyle,
            fontSize: "var(--cv-heading-size, 0.92em)",
            color: headingColor,
          }}
        >
          {titleNode}
        </h2>
      );
    case "accent-bar":
      return (
        <h2
          className="cv-section-heading mb-2 flex items-center gap-2 font-bold tracking-tight"
          style={{
            ...baseStyle,
            fontSize: "var(--cv-heading-size, 1.1em)",
            color: "#0f172a",
          }}
        >
          <span
            aria-hidden="true"
            className="inline-block h-3.5 w-1 rounded-xs"
            style={{ backgroundColor: lineColor }}
          />
          {titleNode}
        </h2>
      );
    case "minimal":
      return (
        <h2
          className="cv-section-heading mb-1.5 font-bold uppercase tracking-wide"
          style={{
            ...baseStyle,
            fontSize: "var(--cv-heading-size, 0.95em)",
            color: headingColor,
          }}
        >
          {titleNode}
        </h2>
      );
    case "academic-rule":
      return (
        <h2
          className="cv-section-heading mb-2.5 border-b-[1.5px] pb-1 font-bold uppercase tracking-[0.04em]"
          style={{
            ...baseStyle,
            fontSize: "var(--cv-heading-size, 1.06em)",
            color: headingColor,
            borderColor: lineColor,
          }}
        >
          {titleNode}
        </h2>
      );
    case "boxed-tint":
      return (
        <h2
          className="cv-section-heading mb-2 rounded-xs px-2.5 py-1 font-bold uppercase tracking-wider"
          style={{
            ...baseStyle,
            fontSize: "var(--cv-heading-size, 0.94em)",
            color: headingColor,
            backgroundColor:
              "color-mix(in srgb, var(--cv-accent) 9%, transparent)",
          }}
        >
          {titleNode}
        </h2>
      );
    case "left-border":
      return (
        <h2
          className="cv-section-heading mb-2 border-l-[3px] pl-2.5 font-bold tracking-tight"
          style={{
            ...baseStyle,
            fontSize: "var(--cv-heading-size, 1.05em)",
            color: headingColor,
            borderColor: lineColor,
          }}
        >
          {titleNode}
        </h2>
      );
  }
}

function EntryBullets({
  bullets,
  style,
}: {
  bullets: readonly string[];
  style?: TemplateDefaultStyle;
}) {
  const nonEmpty = bullets.filter((b) => b.trim().length > 0);
  if (nonEmpty.length === 0) return null;

  if (style?.bulletStyle === "hyphen") {
    return (
      <ul className="mt-1 space-y-0.5 pl-1 text-slate-800">
        {nonEmpty.map((bullet, idx) => (
          <li key={idx} className="flex gap-1.5 leading-[var(--cv-line-height)]">
            <span aria-hidden="true" className="shrink-0 text-slate-500">
              –
            </span>
            <span className="min-w-0 flex-1">
              <CvInlineText text={bullet} accentLinks />
            </span>
          </li>
        ))}
      </ul>
    );
  }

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
  style?: TemplateDefaultStyle,
) {
  const isAcademic = style?.entryStyle === "academic";
  const dates = formatEntryDates(
    entry.startDate,
    entry.endDate,
    entry.isCurrent,
    style,
  );
  const swapOrder = style?.experienceOrder === "company-role";
  const primaryText = swapOrder ? entry.company : entry.role;
  const secondaryText = swapOrder ? entry.role : entry.company;
  const subtitleBelow = style?.subtitlePlacement === "below";
  const subtitleClass = getSubtitleClass(style, isAcademic ? "italic" : "font-normal text-slate-700");
  const dateColorStyle = style?.accentTargets?.dates
    ? { color: "var(--cv-accent)" }
    : undefined;
  const subtitleColorStyle = style?.accentTargets?.subtitles
    ? { color: "var(--cv-accent)" }
    : undefined;
  const showLinkIcon = style?.linkShowIcon ?? isAcademic;
  const locationFirst = style?.dateLocationOrder === "location-first";
  const metaPair = locationFirst
    ? [entry.location, dates].filter(Boolean)
    : [dates, entry.location].filter(Boolean);
  const datePos = style?.dateLocationPosition ?? "right";

  if (isAcademic) {
    const companyNode = secondaryText ? (
      entry.url && !swapOrder ? (
        <a
          href={entry.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`${subtitleClass} ${getLinkClasses(style, false)}`}
          style={{ ...subtitleColorStyle, ...getLinkStyle(style) }}
        >
          {secondaryText}
          {showLinkIcon ? <ExternalLinkArrow /> : null}
        </a>
      ) : (
        <span className={subtitleClass} style={subtitleColorStyle}>
          {secondaryText}
        </span>
      )
    ) : null;

    const metaBlock =
      metaPair.length > 0 ? (
        <div
          className={
            datePos === "left"
              ? "mb-0.5 text-slate-700"
              : "shrink-0 text-right text-slate-900"
          }
          style={{ fontSize: "0.95em", ...dateColorStyle }}
        >
          {datePos === "left" ? (
            metaPair.join(" · ")
          ) : (
            <>
              {metaPair[0] ? <div>{metaPair[0]}</div> : null}
              {metaPair[1] ? <div className="mt-0.5">{metaPair[1]}</div> : null}
            </>
          )}
        </div>
      ) : null;

    return (
      <div
        data-cv-entry-id={entry.id}
        className="cv-entry-block break-inside-avoid"
      >
        <div
          className={
            datePos === "left"
              ? "space-y-0.5"
              : "flex items-start justify-between gap-x-6"
          }
        >
          <div className="min-w-0 flex-1">
            {datePos === "left" ? metaBlock : null}
            <div
              className="text-slate-950"
              style={{ fontSize: "var(--cv-entry-title-size, 1em)" }}
            >
              <span className="font-bold">{primaryText}</span>
              {companyNode && !subtitleBelow ? (
                <>
                  {primaryText ? <span className="font-bold">, </span> : null}
                  {companyNode}
                </>
              ) : null}
            </div>
            {companyNode && subtitleBelow ? (
              <div className="mt-0.5">{companyNode}</div>
            ) : null}

            {entry.summary?.trim() ? (
              <p className="mt-0.5 text-slate-800">
                <CvInlineText text={entry.summary} accentLinks />
              </p>
            ) : null}

            <EntryBullets bullets={entry.bullets} style={style} />
          </div>

          {datePos !== "left" ? metaBlock : null}
        </div>
      </div>
    );
  }

  return (
    <div
      data-cv-entry-id={entry.id}
      className="cv-entry-block break-inside-avoid"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <div
          className="font-semibold text-slate-900"
          style={{ fontSize: "var(--cv-entry-title-size, 1em)" }}
        >
          <span>{primaryText}</span>
          {secondaryText && !subtitleBelow ? (
            <span className={subtitleClass} style={subtitleColorStyle}>
              {" "}
              —{" "}
              {entry.url && !swapOrder ? (
                <a
                  href={entry.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={getLinkClasses(style, true)}
                  style={getLinkStyle(style)}
                >
                  {secondaryText}
                  {showLinkIcon ? <ExternalLinkArrow /> : null}
                </a>
              ) : (
                secondaryText
              )}
            </span>
          ) : null}
        </div>
        {metaPair.length > 0 && datePos !== "left" ? (
          <div
            className="text-slate-600"
            style={{ fontSize: "0.9em", ...dateColorStyle }}
          >
            {metaPair.join(" · ")}
          </div>
        ) : null}
      </div>

      {secondaryText && subtitleBelow ? (
        <div className={`mt-0.5 ${subtitleClass}`} style={subtitleColorStyle}>
          {secondaryText}
        </div>
      ) : null}

      {metaPair.length > 0 && datePos === "left" ? (
        <div
          className="mt-0.5 text-slate-600"
          style={{ fontSize: "0.88em", ...dateColorStyle }}
        >
          {metaPair.join(" · ")}
        </div>
      ) : null}

      {entry.summary?.trim() ? (
        <p className="mt-0.5 text-slate-700">
          <CvInlineText text={entry.summary} accentLinks />
        </p>
      ) : null}

      <EntryBullets bullets={entry.bullets} style={style} />
    </div>
  );
}

function renderEducationEntry(
  entry: EducationEntry,
  style?: TemplateDefaultStyle,
) {
  const isAcademic = style?.entryStyle === "academic";
  const dates = formatEntryDates(entry.startDate, entry.endDate, false, style);
  const swapOrder = style?.educationOrder === "school-degree";
  const subtitleBelow = style?.subtitlePlacement === "below";
  const subtitleClass = getSubtitleClass(style, isAcademic ? "italic" : "font-normal text-slate-700");
  const dateColorStyle = style?.accentTargets?.dates
    ? { color: "var(--cv-accent)" }
    : undefined;
  const locationFirst = style?.dateLocationOrder === "location-first";
  const metaPair = locationFirst
    ? [entry.location, dates].filter(Boolean)
    : [dates, entry.location].filter(Boolean);

  if (isAcademic) {
    const degreeLabel =
      entry.degree && entry.field
        ? /\bin\b/i.test(entry.degree)
          ? `${entry.degree} ${entry.field}`
          : `${entry.degree} in ${entry.field}`
        : entry.degree || entry.field || "";

    const primary = swapOrder ? entry.institution : degreeLabel || entry.institution;
    const secondary = swapOrder
      ? degreeLabel
      : degreeLabel && entry.institution
        ? entry.institution
        : "";

    return (
      <div
        data-cv-entry-id={entry.id}
        className="cv-entry-block break-inside-avoid"
      >
        <div className="flex items-start justify-between gap-x-6">
          <div className="min-w-0 flex-1">
            <div
              className="text-slate-950"
              style={{ fontSize: "var(--cv-entry-title-size, 1em)" }}
            >
              <span className="font-bold">{primary}</span>
              {secondary && !subtitleBelow ? (
                <>
                  <span className="font-bold">, </span>
                  <span className={subtitleClass}>{secondary}</span>
                </>
              ) : null}
            </div>
            {secondary && subtitleBelow ? (
              <div className={`mt-0.5 ${subtitleClass}`}>{secondary}</div>
            ) : null}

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

            <EntryBullets bullets={entry.bullets} style={style} />
          </div>

          {metaPair.length > 0 ? (
            <div
              className="shrink-0 text-right text-slate-900"
              style={{ fontSize: "0.95em", ...dateColorStyle }}
            >
              {metaPair[0] ? <div>{metaPair[0]}</div> : null}
              {metaPair[1] ? <div className="mt-0.5">{metaPair[1]}</div> : null}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  const degreeTitle = [entry.degree, entry.field].filter(Boolean).join(", ");
  const primary = swapOrder ? entry.institution : degreeTitle || entry.institution;
  const secondary = swapOrder
    ? degreeTitle
    : degreeTitle && entry.institution
      ? entry.institution
      : "";

  return (
    <div
      data-cv-entry-id={entry.id}
      className="cv-entry-block break-inside-avoid"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <div
          className="font-semibold text-slate-900"
          style={{ fontSize: "var(--cv-entry-title-size, 1em)" }}
        >
          <span>{primary}</span>
          {secondary && !subtitleBelow ? (
            <span className={subtitleClass}> — {secondary}</span>
          ) : null}
        </div>
        {metaPair.length > 0 ? (
          <div
            className="text-slate-600"
            style={{ fontSize: "0.9em", ...dateColorStyle }}
          >
            {metaPair.join(" · ")}
          </div>
        ) : null}
      </div>

      {secondary && subtitleBelow ? (
        <div className={`mt-0.5 ${subtitleClass}`}>{secondary}</div>
      ) : null}

      {entry.gpa || entry.honors ? (
        <p className="mt-0.5 text-slate-700" style={{ fontSize: "0.92em" }}>
          {[entry.gpa ? formatGpaText(entry.gpa) : "", entry.honors ?? ""]
            .filter(Boolean)
            .join(" · ")}
        </p>
      ) : null}

      <EntryBullets bullets={entry.bullets} style={style} />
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
        <span
          className={
            isAcademic ? "font-bold text-slate-950" : "font-semibold text-slate-900"
          }
        >
          {entry.category}
          {entry.proficiency ? ` (${entry.proficiency})` : ""}:{" "}
        </span>
      ) : null}
      <span>{entry.skills.join(", ")}</span>
    </div>
  );
}

function renderSkillsCustomLayoutBlock(
  sectionId: string,
  entries: readonly SkillGroupEntry[],
  layout: "grouped" | "grid" | "compact" | "pills",
  columns: 1 | 2 | 3,
  isAcademic: boolean,
) {
  const nonEmpty = entries.filter((e) => e.skills.length > 0);
  if (nonEmpty.length === 0) return null;

  const colClass =
    columns === 3
      ? "grid-cols-3"
      : columns === 2
        ? "grid-cols-2"
        : "grid-cols-1";

  if (layout === "pills") {
    return (
      <div
        data-cv-entry-id={`${sectionId}-pills`}
        className={`cv-entry-block grid gap-2.5 ${colClass}`}
      >
        {nonEmpty.map((entry) => (
          <div key={entry.id} data-cv-entry-id={entry.id} className="space-y-1">
            {entry.category ? (
              <div className="text-[0.92em] font-semibold text-slate-900">
                {entry.category}
              </div>
            ) : null}
            <div className="flex flex-wrap gap-1">
              {entry.skills.map((skill, idx) => (
                <span
                  key={`${entry.id}-${idx}`}
                  className="inline-block rounded-sm border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[0.88em] text-slate-800"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (layout === "compact") {
    return (
      <div
        data-cv-entry-id={`${sectionId}-compact`}
        className="cv-entry-block flex flex-wrap gap-x-3 gap-y-1 text-slate-800"
      >
        {nonEmpty.map((entry) => (
          <span key={entry.id} data-cv-entry-id={entry.id}>
            {entry.category ? (
              <strong className="font-semibold text-slate-950">
                {entry.category}:{" "}
              </strong>
            ) : null}
            {entry.skills.join(" · ")}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div
      data-cv-entry-id={`${sectionId}-grid`}
      className={`cv-entry-block grid gap-x-5 gap-y-1.5 ${colClass}`}
    >
      {nonEmpty.map((entry) => (
        <div
          key={entry.id}
          data-cv-entry-id={entry.id}
          className={isAcademic ? "text-slate-900" : "text-slate-800"}
        >
          {entry.category ? (
            <div
              className={
                isAcademic
                  ? "font-bold text-slate-950"
                  : "font-semibold text-slate-900"
              }
            >
              {entry.category}
              {entry.proficiency ? ` (${entry.proficiency})` : ""}
            </div>
          ) : null}
          <div className="text-[0.95em] text-slate-700">
            {entry.skills.join(", ")}
          </div>
        </div>
      ))}
    </div>
  );
}

function renderProjectEntry(
  entry: ProjectEntry,
  style?: TemplateDefaultStyle,
) {
  const isAcademic = style?.entryStyle === "academic";
  const dates = formatEntryDates(entry.startDate, entry.endDate, false, style);
  const showLinkIcon = style?.linkShowIcon ?? isAcademic;
  const dateColorStyle = style?.accentTargets?.dates
    ? { color: "var(--cv-accent)" }
    : undefined;

  if (isAcademic) {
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
          <div
            className="min-w-0 flex-1 text-slate-950"
            style={{ fontSize: "var(--cv-entry-title-size, 1em)" }}
          >
            {entry.url ? (
              <a
                href={entry.url}
                target="_blank"
                rel="noopener noreferrer"
                className={getLinkClasses(style, false)}
                style={getLinkStyle(style)}
              >
                {titleContent}
                {showLinkIcon ? <ExternalLinkArrow /> : null}
              </a>
            ) : (
              titleContent
            )}
          </div>
          {dates ? (
            <div
              className="shrink-0 text-right text-slate-900"
              style={{ fontSize: "0.95em", ...dateColorStyle }}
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

        <EntryBullets bullets={entry.bullets} style={style} />
      </div>
    );
  }

  return (
    <div
      data-cv-entry-id={entry.id}
      className="cv-entry-block break-inside-avoid"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <div
          className="font-semibold text-slate-900"
          style={{ fontSize: "var(--cv-entry-title-size, 1em)" }}
        >
          {entry.url ? (
            <a
              href={entry.url}
              target="_blank"
              rel="noopener noreferrer"
              className={getLinkClasses(style, true)}
              style={getLinkStyle(style)}
            >
              {entry.name}
              {showLinkIcon ? <ExternalLinkArrow /> : null}
            </a>
          ) : (
            <span>{entry.name}</span>
          )}
          {entry.role ? (
            <span className="font-normal text-slate-700"> — {entry.role}</span>
          ) : null}
        </div>
        {dates ? (
          <div
            className="text-slate-600"
            style={{ fontSize: "0.9em", ...dateColorStyle }}
          >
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

      <EntryBullets bullets={entry.bullets} style={style} />
    </div>
  );
}

function renderCertificationEntry(
  entry: CertificationEntry,
  style?: TemplateDefaultStyle,
) {
  const meta = [
    entry.issuer,
    formatSingleDate(entry.issueDate, style),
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
            className={getLinkClasses(style, true)}
            style={getLinkStyle(style)}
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

function renderPublicationEntry(
  entry: PublicationEntry,
  style?: TemplateDefaultStyle,
) {
  const meta = [entry.publisher, formatSingleDate(entry.date, style)]
    .filter(Boolean)
    .join(", ");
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
              className={getLinkClasses(style, true)}
              style={getLinkStyle(style)}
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

function renderAwardEntry(entry: AwardEntry, style?: TemplateDefaultStyle) {
  const meta = [entry.issuer, formatSingleDate(entry.date, style)]
    .filter(Boolean)
    .join(", ");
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

function renderVolunteeringEntry(
  entry: VolunteeringEntry,
  style?: TemplateDefaultStyle,
) {
  const dates = formatEntryDates(
    entry.startDate,
    entry.endDate,
    entry.isCurrent,
    style,
  );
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
      <EntryBullets bullets={entry.bullets} style={style} />
    </div>
  );
}

function renderCustomEntry(entry: CustomEntry, style?: TemplateDefaultStyle) {
  return (
    <div
      data-cv-entry-id={entry.id}
      className="cv-entry-block break-inside-avoid"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <div
          className="font-semibold text-slate-900"
          style={{ fontSize: "var(--cv-entry-title-size, 1em)" }}
        >
          {entry.url ? (
            <a
              href={entry.url}
              target="_blank"
              rel="noopener noreferrer"
              className={getLinkClasses(style, true)}
              style={getLinkStyle(style)}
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
            {[formatSingleDate(entry.date, style), entry.location]
              .filter(Boolean)
              .join(" · ")}
          </div>
        ) : null}
      </div>
      <EntryBullets bullets={entry.bullets} style={style} />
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
            node: renderExperienceEntry(entry, style),
          });
        }
      }
      break;
    case "education":
      for (const entry of section.entries) {
        if (!entry.hidden) {
          items.push({
            id: entry.id,
            node: renderEducationEntry(entry, style),
          });
        }
      }
      break;
    case "skills": {
      const visible = section.entries.filter((e) => !e.hidden);
      const effectiveLayout =
        section.displayStyle ?? style?.skillsLayout ?? "grouped";
      const effectiveCols = section.columns ?? style?.skillsColumns ?? 1;
      if (effectiveLayout !== "grouped" || effectiveCols > 1) {
        const block = renderSkillsCustomLayoutBlock(
          section.id,
          visible,
          effectiveLayout,
          effectiveCols,
          isAcademic,
        );
        if (block) {
          items.push({ id: `${section.id}-skills-block`, node: block });
        }
      } else {
        for (const entry of visible) {
          const node = renderSkillEntry(entry, isAcademic);
          if (node) items.push({ id: entry.id, node });
        }
      }
      break;
    }
    case "projects":
      for (const entry of section.entries) {
        if (!entry.hidden) {
          items.push({
            id: entry.id,
            node: renderProjectEntry(entry, style),
          });
        }
      }
      break;
    case "certifications":
      for (const entry of section.entries) {
        if (!entry.hidden) {
          items.push({
            id: entry.id,
            node: renderCertificationEntry(entry, style),
          });
        }
      }
      break;
    case "publications":
      for (const entry of section.entries) {
        if (!entry.hidden) {
          items.push({
            id: entry.id,
            node: renderPublicationEntry(entry, style),
          });
        }
      }
      break;
    case "languages":
      for (const entry of section.entries) {
        if (!entry.hidden) {
          items.push({ id: entry.id, node: renderLanguageEntry(entry) });
        }
      }
      break;
    case "awards":
      for (const entry of section.entries) {
        if (!entry.hidden) {
          items.push({
            id: entry.id,
            node: renderAwardEntry(entry, style),
          });
        }
      }
      break;
    case "volunteering":
      for (const entry of section.entries) {
        if (!entry.hidden) {
          items.push({
            id: entry.id,
            node: renderVolunteeringEntry(entry, style),
          });
        }
      }
      break;
    case "custom":
      for (const entry of section.entries) {
        if (!entry.hidden) {
          items.push({
            id: entry.id,
            node: renderCustomEntry(entry, style),
          });
        }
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
    <section
      data-cv-section-id={section.id}
      data-page-break-before={section.pageBreakBefore ? "true" : undefined}
      className="cv-section"
      style={
        section.pageBreakBefore
          ? { breakBefore: "page", pageBreakBefore: "always" }
          : undefined
      }
    >
      {first ? (
        <div className="cv-heading-first-entry break-inside-avoid">
          <CvSectionHeading
            title={section.title}
            sectionType={section.type}
            style={style}
          />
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
