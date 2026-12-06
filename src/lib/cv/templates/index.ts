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
    bodyFont:
      overrides.bodyFont && isValidFontId(overrides.bodyFont)
        ? overrides.bodyFont
        : base.bodyFont,
    headingFont:
      overrides.headingFont && isValidFontId(overrides.headingFont)
        ? overrides.headingFont
        : base.headingFont,
    baseFontSizePt: overrides.baseFontSizePt ?? base.baseFontSizePt,
    lineHeight: overrides.lineHeight ?? base.lineHeight,
    marginHorizontalMm:
      overrides.marginHorizontalMm ?? base.marginHorizontalMm,
    marginVerticalMm: overrides.marginVerticalMm ?? base.marginVerticalMm,
    accentColor: overrides.accentColor ?? base.accentColor,
    headerAlignment: overrides.headerAlignment ?? base.headerAlignment,
    headingStyle: overrides.headingStyle ?? base.headingStyle,
    headingCase: overrides.headingCase ?? base.headingCase,
    entryStyle: overrides.entryStyle ?? base.entryStyle,
    sectionSpacingMm: overrides.sectionSpacingMm ?? base.sectionSpacingMm,
    showPageNumbers: overrides.showPageNumbers ?? base.showPageNumbers,
  };
}
