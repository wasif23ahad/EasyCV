import type { CvStyleOverrides } from "../schema";
import { DEFAULT_TEMPLATE_ID, TEMPLATE_PRESETS } from "./presets";
import {
  ATS_COMPATIBILITY_TIERS,
  ENTRY_STYLES,
  HEADER_ALIGNMENTS,
  HEADING_CASES,
  HEADING_STYLES,
  LAYOUT_PRIMITIVES,
  SELF_HOSTED_FONTS,
  type AtsCompatibilityTier,
  type CvTemplatePreset,
  type EntryStyle,
  type HeaderAlignment,
  type HeadingCase,
  type HeadingStyle,
  type LayoutPrimitive,
  type SelfHostedFontId,
  type TemplateDefaultStyle,
  type TemplateSectionPlacement,
} from "./types";

export {
  ATS_COMPATIBILITY_TIERS,
  DEFAULT_TEMPLATE_ID,
  ENTRY_STYLES,
  HEADER_ALIGNMENTS,
  HEADING_CASES,
  HEADING_STYLES,
  LAYOUT_PRIMITIVES,
  SELF_HOSTED_FONTS,
  TEMPLATE_PRESETS,
};

export type {
  AtsCompatibilityTier,
  CvTemplatePreset,
  EntryStyle,
  HeaderAlignment,
  HeadingCase,
  HeadingStyle,
  LayoutPrimitive,
  SelfHostedFontId,
  TemplateDefaultStyle,
  TemplateSectionPlacement,
};

const PRESET_BY_ID = new Map<string, CvTemplatePreset>(
  TEMPLATE_PRESETS.map((preset) => [preset.id, preset]),
);

const FONT_IDS = new Set<string>(SELF_HOSTED_FONTS.map((f) => f.id));

export function listTemplates(): readonly CvTemplatePreset[] {
  return TEMPLATE_PRESETS;
}

export function getTemplateById(id: string): CvTemplatePreset | undefined {
  return PRESET_BY_ID.get(id);
}

export function getTemplateOrDefault(id?: string | null): CvTemplatePreset {
  if (id) {
    const found = PRESET_BY_ID.get(id);
    if (found) return found;
  }
  const fallback = PRESET_BY_ID.get(DEFAULT_TEMPLATE_ID);
  if (!fallback) {
    throw new Error(`Default template "${DEFAULT_TEMPLATE_ID}" is missing`);
  }
  return fallback;
}

export function isValidFontId(fontId: string): fontId is SelfHostedFontId {
  return FONT_IDS.has(fontId);
}

export function resolveTemplateStyle(
  templateId?: string | null,
  overrides?: CvStyleOverrides | null,
): TemplateDefaultStyle {
  const preset = getTemplateOrDefault(templateId);
  const base = preset.defaultStyle;
  if (!overrides) {
    return { ...base };
  }

  return {
    ...base,
    pageSize: overrides.pageSize ?? base.pageSize,
    dateFormat: overrides.dateFormat ?? base.dateFormat,
    bodyFont:
      overrides.bodyFont && isValidFontId(overrides.bodyFont)
        ? overrides.bodyFont
        : base.bodyFont,
    headingFont:
      overrides.headingFont && isValidFontId(overrides.headingFont)
        ? overrides.headingFont
        : base.headingFont,
    baseFontSizePt: overrides.baseFontSizePt ?? base.baseFontSizePt,
    nameSizeBoostPt: overrides.nameSizeBoostPt ?? base.nameSizeBoostPt,
    headlineSizeBoostPt:
      overrides.headlineSizeBoostPt ?? base.headlineSizeBoostPt,
    headingSizeBoostPt: overrides.headingSizeBoostPt ?? base.headingSizeBoostPt,
    entryTitleSizeBoostPt:
      overrides.entryTitleSizeBoostPt ?? base.entryTitleSizeBoostPt,
    lineHeight: overrides.lineHeight ?? base.lineHeight,
    marginHorizontalMm:
      overrides.marginHorizontalMm ?? base.marginHorizontalMm,
    marginVerticalMm: overrides.marginVerticalMm ?? base.marginVerticalMm,
    columnRatio: overrides.columnRatio ?? base.columnRatio,
    accentColor: overrides.accentColor ?? base.accentColor,
    accentTargets: overrides.accentTargets ?? base.accentTargets,
    headerAlignment: overrides.headerAlignment ?? base.headerAlignment,
    headerSeparator: overrides.headerSeparator ?? base.headerSeparator,
    nameBold: overrides.nameBold ?? base.nameBold,
    headlineItalic: overrides.headlineItalic ?? base.headlineItalic,
    headingStyle: overrides.headingStyle ?? base.headingStyle,
    headingCase: overrides.headingCase ?? base.headingCase,
    headingIcons: overrides.headingIcons ?? base.headingIcons,
    entryStyle: overrides.entryStyle ?? base.entryStyle,
    dateLocationPosition:
      overrides.dateLocationPosition ?? base.dateLocationPosition,
    subtitlePlacement: overrides.subtitlePlacement ?? base.subtitlePlacement,
    subtitleStyle: overrides.subtitleStyle ?? base.subtitleStyle,
    bulletStyle: overrides.bulletStyle ?? base.bulletStyle,
    bodyTextAlign: overrides.bodyTextAlign ?? base.bodyTextAlign,
    dateLocationOrder: overrides.dateLocationOrder ?? base.dateLocationOrder,
    sectionSpacingMm: overrides.sectionSpacingMm ?? base.sectionSpacingMm,
    showPhoto: overrides.showPhoto ?? base.showPhoto,
    photoSizePx: overrides.photoSizePx ?? base.photoSizePx,
    photoShape: overrides.photoShape ?? base.photoShape,
    photoGrayscale: overrides.photoGrayscale ?? base.photoGrayscale,
    linkUnderline: overrides.linkUnderline ?? base.linkUnderline,
    linkAccentColor: overrides.linkAccentColor ?? base.linkAccentColor,
    linkShowIcon: overrides.linkShowIcon ?? base.linkShowIcon,
    showPageNumbers: overrides.showPageNumbers ?? base.showPageNumbers,
    footerShowName: overrides.footerShowName ?? base.footerShowName,
    footerShowEmail: overrides.footerShowEmail ?? base.footerShowEmail,
    footerCustomText: overrides.footerCustomText ?? base.footerCustomText,
    experienceOrder: overrides.experienceOrder ?? base.experienceOrder,
    educationOrder: overrides.educationOrder ?? base.educationOrder,
    skillsLayout: overrides.skillsLayout ?? base.skillsLayout,
    skillsColumns: overrides.skillsColumns ?? base.skillsColumns,
  };
}
