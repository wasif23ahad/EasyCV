import { describe, expect, it } from "vitest";
import { listTemplates } from "./templates";
import {
  DEFAULT_ONBOARDING_ANSWERS,
  recommendTemplates,
  type OnboardingProfileAnswers,
} from "./recommend";

describe("deterministic template recommendation engine", () => {
  it("covers all 18 templates across topMatches (3) and otherTemplates (15)", () => {
    const result = recommendTemplates(DEFAULT_ONBOARDING_ANSWERS);
    const totalPresets = listTemplates().length;

    expect(result.topMatches).toHaveLength(3);
    expect(result.topMatches[0]?.matchLabel).toBe("Best match");
    expect(result.topMatches[1]?.matchLabel).toBe("Strong fit");
    expect(result.otherTemplates).toHaveLength(totalPresets - 3);

    const combinedIds = new Set([
      ...result.topMatches.map((m) => m.preset.id),
      ...result.otherTemplates.map((p) => p.id),
    ]);
    expect(combinedIds.size).toBe(totalPresets);
  });

  it("recommends Academic Classic / Academic Minimal for academic researchers with publications-first order", () => {
    const academic: OnboardingProfileAnswers = {
      resumeTrack: "academic",
      field: "research-academia",
      country: "us-ca",
      experienceLevel: "senior",
      layoutPreference: "ats-first",
      highlights: ["publications", "awards"],
    };

    const result = recommendTemplates(academic);
    expect(result.topMatches[0]?.preset.id).toBe("classic-academic");
    expect(result.recommendedOverrides.pageSize).toBe("Letter");
    expect(result.recommendedOverrides.showPhoto).toBe(false);
    expect(result.recommendedOverrides.entryStyle).toBe("academic");
    expect(result.recommendedOverrides.showPageNumbers).toBe(true);
    expect(result.suggestedSections.indexOf("education")).toBeLessThan(
      result.suggestedSections.indexOf("experience"),
    );
    expect(result.suggestedSections).toContain("publications");
    expect(result.sampleProfileId).toBe("research-academia");
  });

  it("applies regional paper sizes and photo norms deterministically", () => {
    const ukRes = recommendTemplates({
      ...DEFAULT_ONBOARDING_ANSWERS,
      country: "uk-ie",
    });
    expect(ukRes.recommendedOverrides.pageSize).toBe("A4");
    expect(ukRes.recommendedOverrides.showPhoto).toBe(false);

    const euRes = recommendTemplates({
      ...DEFAULT_ONBOARDING_ANSWERS,
      country: "eu-dach",
      field: "product-design",
      layoutPreference: "modern-sidebar",
    });
    expect(euRes.recommendedOverrides.pageSize).toBe("A4");
    expect(euRes.topMatches[0]?.preset.layout).toMatch(/^sidebar-/);
  });

  it("prioritizes header-two-column templates when balanced layout is preferred", () => {
    const balanced = recommendTemplates({
      ...DEFAULT_ONBOARDING_ANSWERS,
      layoutPreference: "balanced",
    });
    expect(balanced.topMatches[0]?.preset.layout).toBe("header-two-column");
    expect(balanced.topMatches[0]?.reasons.length).toBeGreaterThan(0);
  });

  it("is 100% deterministic across repeated invocations", () => {
    const a = recommendTemplates(DEFAULT_ONBOARDING_ANSWERS);
    const b = recommendTemplates(DEFAULT_ONBOARDING_ANSWERS);
    expect(a.topMatches.map((m) => m.preset.id)).toEqual(
      b.topMatches.map((m) => m.preset.id),
    );
    expect(a.topMatches.map((m) => m.score)).toEqual(
      b.topMatches.map((m) => m.score),
    );
  });
});
