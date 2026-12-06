import { describe, expect, it } from "vitest";
import {
  CURRENT_CV_POLICY_VERSION,
  CV_POLICY_V1,
  combineRubricScores,
  getCvPolicy,
  renderPolicyMarkdown,
} from "./policy";

describe("CV policy v1 and scoring rubric", () => {
  it("exposes version 1.0.0 and rubric weights summing to exactly 100", () => {
    const policy = getCvPolicy();
    expect(policy.version).toBe(CURRENT_CV_POLICY_VERSION);

    const totalWeight = policy.rubric.reduce((sum, dim) => sum + dim.weight, 0);
    expect(totalWeight).toBe(100);

    const byId = Object.fromEntries(policy.rubric.map((d) => [d.id, d]));
    expect(byId.keyword_match?.weight).toBe(30);
    expect(byId.keyword_match?.scoredBy).toBe("easycv");
    expect(byId.relevant_experience?.weight).toBe(25);
    expect(byId.relevant_experience?.scoredBy).toBe("ai");
    expect(byId.impact?.weight).toBe(20);
    expect(byId.impact?.scoredBy).toBe("ai");
    expect(byId.readability?.weight).toBe(15);
    expect(byId.readability?.scoredBy).toBe("ai");
    expect(byId.ats_compliance?.weight).toBe(10);
    expect(byId.ats_compliance?.scoredBy).toBe("easycv");
  });

  it("combines rubric sub-scores using policy weights and clamps out-of-range inputs", () => {
    const score = combineRubricScores({
      keywordMatch: 80, // 24
      relevantExperience: 90, // 22.5
      impact: 70, // 14
      readability: 80, // 12
      atsCompliance: 100, // 10
    });
    expect(score).toBe(82.5);

    const clamped = combineRubricScores({
      keywordMatch: 150,
      relevantExperience: -20,
      impact: 100,
      readability: 100,
      atsCompliance: 100,
    });
    expect(clamped).toBe(75);
  });

  it("renders human- and AI-readable Markdown containing truthfulness rules and rubric table", () => {
    const md = renderPolicyMarkdown(CV_POLICY_V1);
    expect(md).toContain("Policy version: `1.0.0`");
    expect(md).toContain("sourceEntryId");
    expect(md).toContain("| Keyword match | 30 | EasyCV (deterministic) |");
  });
});
