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

  const containerStyle = isSheet
    ? {
        ...cssVars,
        width: `${dimensions.widthMm}mm`,
        minHeight: `${dimensions.heightMm}mm`,
        padding: `${style.marginVerticalMm}mm ${style.marginHorizontalMm}mm`,
      }
    : cssVars;

  const contactItems = [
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
        className={`cv-header break-inside-avoid border-b pb-4 ${
          isCentered ? "text-center" : "text-left"
        }`}
        style={{
          borderColor: "color-mix(in srgb, var(--cv-accent) 30%, transparent)",
        }}
      >
        <h1
          className="font-bold tracking-tight"
          style={{
            fontFamily: "var(--cv-font-heading)",
            fontSize: "1.75em",
            lineHeight: 1.15,
            color: "var(--cv-accent)",
          }}
        >
          {content.senderName || "Your Name"}
        </h1>
        {content.senderHeadline ? (
          <p
            className="mt-1 font-medium text-slate-700"
            style={{ fontSize: "1.05em", lineHeight: 1.3 }}
          >
            {content.senderHeadline}
          </p>
        ) : null}
        {contactItems.length > 0 ? (
          <div
            className={`mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-600 ${
              isCentered ? "justify-center" : "justify-start"
            }`}
            style={{ fontSize: "0.9em" }}
          >
            {contactItems.map((item, idx) => (
              <span key={`${item}-${idx}`} className="inline-flex items-center gap-2.5">
                {idx > 0 ? (
                  <span aria-hidden="true" className="text-slate-300">
                    •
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
        <div className="space-y-3.5 text-slate-800">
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
