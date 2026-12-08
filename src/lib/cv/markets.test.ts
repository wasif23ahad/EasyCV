import { describe, expect, it } from "vitest";
import { APPLICATION_MARKETS, getApplicationMarket, getMarketStyleOverrides } from "./markets";
import { DEFAULT_ONBOARDING_ANSWERS, recommendTemplates } from "./recommend";
import { createGuidedStarterDocument, SAMPLE_PROFILES } from "./sample-profiles";
import { createTemplateSampleDocument } from "./template-sample";
import { cvDocumentSchema } from "./schema";
import { getTemplateById, listTemplates } from "./templates";

describe("Bangladesh and international application markets", () => {
  it("provides valid curated templates and paper sizes for every destination", () => {
    for (const market of APPLICATION_MARKETS) {
      expect(market.templateIds.length).toBeGreaterThanOrEqual(4);
      for (const id of market.templateIds) expect(getTemplateById(id)).toBeDefined();
      const dedicated = getTemplateById(market.templateIds[0]!);
      expect(dedicated?.defaultStyle.pageSize).toBe(market.pageSize);
      expect(dedicated?.defaultStyle.showPhoto).toBe(false);
      expect(getMarketStyleOverrides(market.id)?.pageSize).toBe(market.pageSize);
      const result = recommendTemplates({ ...DEFAULT_ONBOARDING_ANSWERS, country: market.id, field: "general" });
      expect(result.topMatches.some(item => item.preset.id === market.templateIds[0])).toBe(true);
      expect(result.recommendedOverrides.pageSize).toBe(market.pageSize);
      expect(result.recommendedOverrides.showPhoto).toBe(false);
    }
    expect(getApplicationMarket("unknown")).toBeUndefined();
    expect(getMarketStyleOverrides("unknown")).toBeUndefined();
  });

  it("never assumes relocation or changes a user's actual location based on the target market", () => {
    for (const market of APPLICATION_MARKETS) {
      const answers = { ...DEFAULT_ONBOARDING_ANSWERS, country: market.id };
      expect(createGuidedStarterDocument(answers).basics.location).toBe("");
      expect(createGuidedStarterDocument(answers, { location: "Chattogram, Bangladesh" }).basics.location).toBe("Chattogram, Bangladesh");
    }
  });

  it("curates valid fictional examples without changing the source profile", () => {
    for (const profile of SAMPLE_PROFILES) {
      const original = structuredClone(profile.document);
      for (const preset of listTemplates()) {
        const sample = createTemplateSampleDocument(profile.document, preset.id);
        expect(cvDocumentSchema.safeParse(sample).success).toBe(true);
        expect(sample.basics).toEqual(original.basics);
        expect(sample.sections.length).toBeGreaterThanOrEqual(5);
      }
      expect(profile.document).toEqual(original);
    }
  });
});
