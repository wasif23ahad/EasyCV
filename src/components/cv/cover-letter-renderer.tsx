import type { CoverLetterContent } from "@/lib/cv/cover-letter";
import { splitCoverLetterParagraphs } from "@/lib/cv/cover-letter";
import type { CvStyleOverrides } from "@/lib/cv/schema";
import { getTemplateOrDefault, resolveTemplateStyle } from "@/lib/cv/templates";
import { buildCvCssVariables, getPageDimensions } from "./cv-theme";
import { CvInlineText } from "./inline-text";

export interface CoverLetterRendererProps {
  content: CoverLetterContent;
  templateId?: string | null;
  styleOverrides?: CvStyleOverrides | null;
  mode?: "print" | "sheet";
}

export function CoverLetterRenderer({
  content,
  templateId,
  styleOverrides,
  mode = "sheet",
}: CoverLetterRendererProps) {
  const preset = getTemplateOrDefault(templateId);
  const style = resolveTemplateStyle(preset.id, styleOverrides);
  const dimensions = getPageDimensions(style.pageSize);
  const cssVars = buildCvCssVariables(style);
  const isSheet = mode === "sheet";
  const isCentered = style.headerAlignment === "center";
  const isAcademic = style.entryStyle === "academic";

  const containerStyle = isSheet
    ? {
        ...cssVars,
        width: `${dimensions.widthMm}mm`,
        minHeight: `${dimensions.heightMm}mm`,
        padding: `${style.marginVerticalMm}mm ${style.marginHorizontalMm}mm`,
      }
    : cssVars;

  const contactItems = isAcademic
    ? [
        content.senderLocation,
        content.senderEmail,
        content.senderPhone,
      ].filter(Boolean) as string[]
    : [
        content.senderEmail,
        content.senderPhone,
        content.senderLocation,
      ].filter(Boolean) as string[];

  const recipientLines = [
    content.recipientName,
    content.recipientTitle,
    content.company,
    content.companyAddress,
  ].filter(Boolean) as string[];

  const subjectLine =
    content.subject ||
    (content.role ? `Re: Application for ${content.role}` : "");

  const paragraphs = splitCoverLetterParagraphs(content.body);
  const bodyAlign = content.bodyAlign ?? style.bodyTextAlign ?? "left";
  const bodyAlignClass =
    bodyAlign === "center"
      ? "text-center"
      : bodyAlign === "right"
        ? "text-right"
        : bodyAlign === "justify"
          ? "text-justify"
          : "text-left";

  return (
    <article
      data-cv-render-ready="true"
      data-cover-letter-template={preset.id}
      data-cover-letter-page-size={style.pageSize}
      className={`cv-document-root bg-white text-slate-900 ${
        isSheet ? "mx-auto shadow-md border border-slate-200" : "w-full"
      }`}
      style={containerStyle}
    >
      {/* Sender Header — shares typography, accent color, and alignment with the CV template */}
      <header
        className={`cv-header break-inside-avoid pb-4 ${
          isAcademic ? "border-b-[1.5px]" : "border-b"
        } ${isCentered ? "text-center" : "text-left"}`}
        style={{
          borderColor: isAcademic
            ? "var(--cv-accent)"
            : "color-mix(in srgb, var(--cv-accent) 30%, transparent)",
        }}
      >
        <h1
          className="font-bold tracking-tight"
          style={{
            fontFamily: "var(--cv-font-heading)",
            fontSize: isAcademic ? "1.9em" : "1.75em",
            lineHeight: 1.15,
            color: "var(--cv-accent)",
          }}
        >
          {content.senderName || "Your Name"}
        </h1>
        {content.senderHeadline ? (
          <p
            className={
              isAcademic
                ? "mt-1 font-normal tracking-[0.02em] text-slate-900"
                : "mt-1 font-medium text-slate-700"
            }
            style={{ fontSize: "1.05em", lineHeight: 1.3 }}
          >
            {content.senderHeadline}
          </p>
        ) : null}
        {contactItems.length > 0 ? (
          <div
            className={`mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 ${
              isAcademic ? "text-slate-800" : "text-slate-600"
            } ${isCentered ? "justify-center" : "justify-start"}`}
            style={{ fontSize: "0.9em" }}
          >
            {contactItems.map((item, idx) => (
              <span key={`${item}-${idx}`} className="inline-flex items-center gap-2.5">
                {idx > 0 ? (
                  <span
                    aria-hidden="true"
                    className={isAcademic ? "text-slate-400" : "text-slate-300"}
                  >
                    {isAcademic ? "|" : "•"}
                  </span>
                ) : null}
                <span>{item}</span>
              </span>
            ))}
          </div>
        ) : null}
      </header>

      {/* Date & Recipient */}
      <div className="mt-6 space-y-4">
        {content.date ? (
          <p className="text-slate-600" style={{ fontSize: "0.95em" }}>
            {content.date}
          </p>
        ) : null}

        {recipientLines.length > 0 ? (
          <address className="not-italic text-slate-800 leading-snug">
            {recipientLines.map((line, idx) => (
              <div key={`${line}-${idx}`} className={idx === 0 ? "font-medium" : ""}>
                {line}
              </div>
            ))}
          </address>
        ) : null}

        {subjectLine ? (
          <p
            className="font-semibold"
            style={{
              fontFamily: "var(--cv-font-heading)",
              color: "var(--cv-accent)",
            }}
          >
            {subjectLine}
          </p>
        ) : null}

        {content.salutation ? (
          <p className="pt-1 text-slate-900">{content.salutation}</p>
        ) : null}

        {/* Letter Body */}
        <div
          data-cv-text-align={bodyAlign}
          className={`space-y-3.5 text-slate-800 ${bodyAlignClass}`}
        >
          {paragraphs.length === 0 ? (
            <p className="italic text-slate-400">
              Write your cover letter body paragraphs here...
            </p>
          ) : (
            paragraphs.map((paragraph, idx) => (
              <p
                key={idx}
                className="leading-[var(--cv-line-height)] whitespace-pre-line"
              >
                <CvInlineText text={paragraph} />
              </p>
            ))
          )}
        </div>

        {/* Closing & Signature */}
        <div className="cv-entry-block break-inside-avoid pt-4">
          {content.closing ? (
            <p className="text-slate-800">{content.closing}</p>
          ) : null}
          {content.senderName ? (
            <p
              className="mt-3 font-semibold text-slate-900"
              style={{ fontFamily: "var(--cv-font-heading)" }}
            >
              {content.senderName}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
