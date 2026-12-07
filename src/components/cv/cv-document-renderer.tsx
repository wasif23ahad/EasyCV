import type { CvDocument, CvStyleOverrides } from "@/lib/cv/schema";
import {
  buildCvCssVariables,
  getTwoColumnGridTemplate,
  resolveCvRenderContext,
} from "./cv-theme";
import { CvHeader, CvSectionView } from "./section-blocks";

export interface CvDocumentRendererProps {
  document: CvDocument;
  templateId?: string | null;
  styleOverrides?: CvStyleOverrides | null;
  mode?: "print" | "sheet";
}

export function CvDocumentRenderer({
  document,
  templateId,
  styleOverrides,
  mode = "sheet",
}: CvDocumentRendererProps) {
  const { preset, style, dimensions, mainSections, secondarySections } =
    resolveCvRenderContext(document, templateId, styleOverrides);

  const cssVars = buildCvCssVariables(style);
  const isSheet = mode === "sheet";

  const containerStyle = isSheet
    ? {
        ...cssVars,
        width: `${dimensions.widthMm}mm`,
        minHeight: `${dimensions.heightMm}mm`,
        padding: `${style.marginVerticalMm}mm ${style.marginHorizontalMm}mm`,
      }
    : cssVars;

  return (
    <article
      data-cv-render-ready="true"
      data-cv-template={preset.id}
      data-cv-layout={preset.layout}
      data-cv-page-size={style.pageSize}
      className={`cv-document-root bg-white text-slate-900 ${
        isSheet ? "mx-auto flex flex-col shadow-sm" : "w-full"
      }`}
      style={containerStyle}
    >
      {preset.layout === "classic" ? (
        <div
          className="flex flex-col"
          style={{ gap: "var(--cv-section-gap, 4.2mm)" }}
        >
          <CvHeader basics={document.basics} style={style} />
          <div
            className="flex flex-col"
            style={{ gap: "var(--cv-section-gap, 4.2mm)" }}
          >
            {mainSections.map((section) => (
              <CvSectionView
                key={section.id}
                section={section}
                style={style}
              />
            ))}
          </div>
        </div>
      ) : null}

      {preset.layout === "header-two-column" ? (
        <div
          className="flex flex-1 flex-col"
          style={{ gap: "var(--cv-section-gap, 4.2mm)" }}
        >
          <CvHeader basics={document.basics} style={style} />
          <div
            className="grid flex-1 gap-6"
            style={{
              gridTemplateColumns: getTwoColumnGridTemplate(preset.layout, style),
            }}
          >
            <div
              className="cv-col-main flex flex-col"
              style={{ gap: "var(--cv-section-gap, 4.2mm)" }}
            >
              {mainSections.map((section) => (
                <CvSectionView
                  key={section.id}
                  section={section}
                  style={style}
                />
              ))}
            </div>
            <aside
              className="cv-col-secondary flex flex-col"
              style={{ gap: "var(--cv-section-gap, 4.2mm)" }}
            >
              {secondarySections.map((section) => (
                <CvSectionView
                  key={section.id}
                  section={section}
                  style={style}
                />
              ))}
            </aside>
          </div>
        </div>
      ) : null}

      {preset.layout === "sidebar-left" ? (
        <div
          className="grid flex-1 gap-6"
          style={{
            gridTemplateColumns: getTwoColumnGridTemplate(preset.layout, style),
          }}
        >
          {/* Keep basics + main career narrative first in DOM order for clean PDF reading order, positioned visually in column 2 */}
          <div
            className="cv-col-main col-start-2 row-start-1 flex flex-col"
            style={{ gap: "var(--cv-section-gap, 4.2mm)" }}
          >
            <CvHeader basics={document.basics} style={style} compact />
            {mainSections.map((section) => (
              <CvSectionView
                key={section.id}
                section={section}
                style={style}
              />
            ))}
          </div>
          <aside
            className="cv-col-secondary col-start-1 row-start-1 flex flex-col rounded-md p-3.5"
            style={{
              backgroundColor: "var(--cv-secondary-bg)",
              gap: "var(--cv-section-gap, 4.2mm)",
            }}
          >
            {secondarySections.map((section) => (
              <CvSectionView
                key={section.id}
                section={section}
                style={style}
              />
            ))}
          </aside>
        </div>
      ) : null}

      {preset.layout === "sidebar-right" ? (
        <div
          className="grid flex-1 gap-6"
          style={{
            gridTemplateColumns: getTwoColumnGridTemplate(preset.layout, style),
          }}
        >
          <div
            className="cv-col-main flex flex-col"
            style={{ gap: "var(--cv-section-gap, 4.2mm)" }}
          >
            <CvHeader basics={document.basics} style={style} compact />
            {mainSections.map((section) => (
              <CvSectionView
                key={section.id}
                section={section}
                style={style}
              />
            ))}
          </div>
          <aside
            className="cv-col-secondary flex flex-col rounded-md p-3.5"
            style={{
              backgroundColor: "var(--cv-secondary-bg)",
              gap: "var(--cv-section-gap, 4.2mm)",
            }}
          >
            {secondarySections.map((section) => (
              <CvSectionView
                key={section.id}
                section={section}
                style={style}
              />
            ))}
          </aside>
        </div>
      ) : null}
    </article>
  );
}
