import { describe, expect, it } from "vitest";
import { SECTION_TYPES, cvStyleOverridesSchema } from "../schema";
import {
  DEFAULT_TEMPLATE_ID,
  LAYOUT_PRIMITIVES,
  SELF_HOSTED_FONTS,
  getTemplateById,
  getTemplateOrDefault,
  isValidFontId,
  listTemplates,
  resolveTemplateStyle,
} from "./index";

describe("CV template registry and presets", () => {
  it("ships 24 original presets covering all 4 layout primitives with unique IDs and names", () => {
    const presets = listTemplates();
    expect(presets).toHaveLength(24);

    const ids = new Set(presets.map((p) => p.id));
    const names = new Set(presets.map((p) => p.name));
    expect(ids.size).toBe(24);
    expect(names.size).toBe(24);

    const academic = getTemplateById("classic-academic");
    expect(academic).toMatchObject({
      layout: "classic",
      atsCompatibility: "strict",
      defaultStyle: {
        bodyFont: "source-serif-4",
        headingFont: "source-serif-4",
        headerAlignment: "center",
        headingStyle: "academic-rule",
        entryStyle: "academic",
        showPageNumbers: true,
      },
    });

    for (const primitive of LAYOUT_PRIMITIVES) {
      const count = presets.filter((p) => p.layout === primitive).length;
      expect(count).toBeGreaterThanOrEqual(1);
    }

    expect(getTemplateById(DEFAULT_TEMPLATE_ID)).toBeDefined();
  });

  it("flags all sidebar-left and sidebar-right presets as modern-only ATS compatibility", () => {
    for (const preset of listTemplates()) {
      if (preset.layout === "sidebar-left" || preset.layout === "sidebar-right") {
        expect(preset.atsCompatibility).toBe("modern-only");
        expect(preset.atsNote.toLowerCase()).toContain("modern ats");
      }
      expect(preset.marketTag?.trim().length).toBeGreaterThan(2);
      expect(preset.bestFor && preset.bestFor.length).toBeGreaterThanOrEqual(2);
      expect(preset.defaultStyle.accentColor).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("places every CvSectionType exactly once across main and secondary columns for all presets", () => {
    for (const preset of listTemplates()) {
      const combined = [
        ...preset.sectionPlacement.main,
        ...preset.sectionPlacement.secondary,
      ];
      expect(combined).toHaveLength(SECTION_TYPES.length);
      expect(new Set(combined)).toEqual(new Set(SECTION_TYPES));

      if (preset.layout === "classic") {
        expect(preset.sectionPlacement.secondary).toHaveLength(0);
      } else {
        expect(preset.sectionPlacement.secondary.length).toBeGreaterThan(0);
      }
    }
  });

  it("uses only registered SIL OFL self-hosted fonts and resolves overrides safely", () => {
    for (const font of SELF_HOSTED_FONTS) {
      expect(font.license).toContain("SIL OFL");
      expect(font.fontsourcePackage.startsWith("@fontsource/")).toBe(true);
    }

    for (const preset of listTemplates()) {
      expect(isValidFontId(preset.defaultStyle.bodyFont)).toBe(true);
      expect(isValidFontId(preset.defaultStyle.headingFont)).toBe(true);
    }

    const fallback = getTemplateOrDefault("unknown-template-id");
    expect(fallback.id).toBe(DEFAULT_TEMPLATE_ID);

    const resolved = resolveTemplateStyle("classic-clean", {
      pageSize: "Letter",
      bodyFont: "not-a-registered-font",
      headingFont: "source-serif-4",
      accentColor: "#0f766e",
    });

    expect(resolved.pageSize).toBe("Letter");
    expect(resolved.bodyFont).toBe("inter");
    expect(resolved.headingFont).toBe("source-serif-4");
    expect(resolved.accentColor).toBe("#0f766e");
  });

  it("supports optional dynamic style overrides including typography boosts, entry layouts, and skills styles", () => {
    const parsed = cvStyleOverridesSchema.parse({
      entryStyle: "academic",
      headingCase: "capitalize",
      sectionSpacingMm: 6.5,
      dateFormat: "MM/YYYY",
      nameSizeBoostPt: 12,
      headlineSizeBoostPt: 2,
      headingSizeBoostPt: 1.5,
      entryTitleSizeBoostPt: 1,
      columnRatio: 34,
      dateLocationPosition: "right",
      subtitlePlacement: "below",
      subtitleStyle: "italic",
      bulletStyle: "hyphen",
      dateLocationOrder: "location-first",
      headingIcons: "outline",
      accentTargets: { headings: true, links: true, name: false },
      headerSeparator: "pipe",
      linkUnderline: true,
      linkShowIcon: true,
      footerShowName: true,
      footerCustomText: "Confidential Portfolio",
      skillsLayout: "pills",
      skillsColumns: 2,
      bodyTextAlign: "justify",
    });

    const resolved = resolveTemplateStyle("classic-clean", parsed);
    expect(resolved.entryStyle).toBe("academic");
    expect(resolved.headingCase).toBe("capitalize");
    expect(resolved.sectionSpacingMm).toBe(6.5);
    expect(resolved.dateFormat).toBe("MM/YYYY");
    expect(resolved.nameSizeBoostPt).toBe(12);
    expect(resolved.skillsLayout).toBe("pills");
    expect(resolved.skillsColumns).toBe(2);
    expect(resolved.bulletStyle).toBe("hyphen");
    expect(resolved.bodyTextAlign).toBe("justify");

    const invalidSpacing = cvStyleOverridesSchema.safeParse({
      sectionSpacingMm: 25,
    });
    expect(invalidSpacing.success).toBe(false);
  });
});
