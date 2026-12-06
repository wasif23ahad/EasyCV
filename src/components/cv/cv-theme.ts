import type { CSSProperties } from "react";
import type {
  CvDocument,
  CvPageSize,
  CvSection,
  CvStyleOverrides,
} from "@/lib/cv/schema";
import {
  SELF_HOSTED_FONTS,
  getTemplateOrDefault,
  resolveTemplateStyle,
  type CvTemplatePreset,
  type SelfHostedFontId,
  type TemplateDefaultStyle,
} from "@/lib/cv/templates";

const MM_TO_PX = 96 / 25.4;

export interface PageDimensions {
  widthMm: number;
  heightMm: number;
  widthPx: number;
  heightPx: number;
}

export function getPageDimensions(pageSize: CvPageSize): PageDimensions {
  if (pageSize === "Letter") {
    const widthMm = 215.9;
    const heightMm = 279.4;
    return {
      widthMm,
      heightMm,
      widthPx: Math.round(widthMm * MM_TO_PX * 100) / 100,
      heightPx: Math.round(heightMm * MM_TO_PX * 100) / 100,
    };
  }

  const widthMm = 210;
  const heightMm = 297;
  return {
    widthMm,
    heightMm,
    widthPx: Math.round(widthMm * MM_TO_PX * 100) / 100,
    heightPx: Math.round(heightMm * MM_TO_PX * 100) / 100,
  };
}

export function mmToPx(mm: number): number {
  return Math.round(mm * MM_TO_PX * 100) / 100;
}

export function getFontCssStack(fontId: SelfHostedFontId): string {
  const found = SELF_HOSTED_FONTS.find((f) => f.id === fontId);
  return found ? found.cssStack : '"Inter", ui-sans-serif, system-ui, sans-serif';
}

export function getTwoColumnGridTemplate(
  layout: CvTemplatePreset["layout"],
  style: TemplateDefaultStyle,
): string {
  const ratio = style.columnRatio ?? 34;
  const secondaryFr = Math.max(24, Math.min(48, ratio));
  const mainFr = 100 - secondaryFr;
  if (layout === "sidebar-left") {
    return `minmax(0, ${secondaryFr}fr) minmax(0, ${mainFr}fr)`;
  }
  return `minmax(0, ${mainFr}fr) minmax(0, ${secondaryFr}fr)`;
}

export function buildCvCssVariables(style: TemplateDefaultStyle): CSSProperties {
  const basePt = style.baseFontSizePt;
  const namePt =
    style.nameSizeBoostPt !== undefined
      ? basePt + style.nameSizeBoostPt
      : undefined;
  const headlinePt =
    style.headlineSizeBoostPt !== undefined
      ? basePt + style.headlineSizeBoostPt
      : undefined;
  const headingPt =
    style.headingSizeBoostPt !== undefined
      ? basePt + style.headingSizeBoostPt
      : undefined;
  const entryTitlePt =
    style.entryTitleSizeBoostPt !== undefined
      ? basePt + style.entryTitleSizeBoostPt
      : undefined;

  return {
    "--cv-font-body": getFontCssStack(style.bodyFont),
    "--cv-font-heading": getFontCssStack(style.headingFont),
    "--cv-font-size": `${basePt}pt`,
    ...(namePt !== undefined ? { "--cv-name-size": `${namePt}pt` } : {}),
    ...(headlinePt !== undefined
      ? { "--cv-headline-size": `${headlinePt}pt` }
      : {}),
    ...(headingPt !== undefined
      ? { "--cv-heading-size": `${headingPt}pt` }
      : {}),
    ...(entryTitlePt !== undefined
      ? { "--cv-entry-title-size": `${entryTitlePt}pt` }
      : {}),
    "--cv-line-height": String(style.lineHeight),
    "--cv-accent": style.accentColor,
    "--cv-secondary-bg": style.secondaryBackground ?? "#f8fafc",
    "--cv-section-gap": `${style.sectionSpacingMm ?? 4.2}mm`,
    fontFamily: "var(--cv-font-body)",
    fontSize: "var(--cv-font-size)",
    lineHeight: style.lineHeight,
    color: "#0f172a",
  } as CSSProperties;
}

export function partitionSectionsForPreset(
  doc: CvDocument,
  preset: CvTemplatePreset,
): {
  mainSections: CvSection[];
  secondarySections: CvSection[];
} {
  const visible = doc.sections.filter((s) => s.visible !== false);

  if (preset.layout === "classic") {
    return {
      mainSections: visible,
      secondarySections: [],
    };
  }

  const secondarySet = new Set(preset.sectionPlacement.secondary);
  const mainSections: CvSection[] = [];
  const secondarySections: CvSection[] = [];

  for (const section of visible) {
    if (secondarySet.has(section.type)) {
      secondarySections.push(section);
    } else {
      mainSections.push(section);
    }
  }

  return { mainSections, secondarySections };
}

export function resolveCvRenderContext(
  doc: CvDocument,
  templateId?: string | null,
  styleOverrides?: CvStyleOverrides | null,
): {
  preset: CvTemplatePreset;
  style: TemplateDefaultStyle;
  dimensions: PageDimensions;
  mainSections: CvSection[];
  secondarySections: CvSection[];
} {
  const preset = getTemplateOrDefault(templateId);
  const style = resolveTemplateStyle(preset.id, styleOverrides);
  const dimensions = getPageDimensions(style.pageSize);
  const { mainSections, secondarySections } = partitionSectionsForPreset(
    doc,
    preset,
  );

  return {
    preset,
    style,
    dimensions,
    mainSections,
    secondarySections,
  };
}
