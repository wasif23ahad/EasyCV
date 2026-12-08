import type { CvSectionType, CvStyleOverrides } from "./schema";
import { listTemplates, type CvTemplatePreset } from "./templates";
import { APPLICATION_MARKET_IDS, getApplicationMarket, getMarketStyleOverrides } from "./markets";

export const RESUME_TRACKS = [
  "professional",
  "academic",
  "executive",
  "student",
] as const;
export type ResumeTrack = (typeof RESUME_TRACKS)[number];

export const JOB_FIELDS = [
  "engineering-ai",
  "research-academia",
  "product-design",
  "business-finance",
  "healthcare-operations",
  "general",
] as const;
export type JobField = (typeof JOB_FIELDS)[number];

export const TARGET_COUNTRIES = [
  ...APPLICATION_MARKET_IDS,
  "us-ca",
  "uk-ie",
  "eu-dach",
  "apac-global",
] as const;
export type TargetCountry = (typeof TARGET_COUNTRIES)[number];

export const EXPERIENCE_LEVELS = ["entry", "mid", "senior", "lead"] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

export const LAYOUT_PREFERENCES = [
  "no-preference",
  "ats-first",
  "balanced",
  "modern-sidebar",
] as const;
export type LayoutPreference = (typeof LAYOUT_PREFERENCES)[number];

export const PROFILE_HIGHLIGHTS = [
  "projects",
  "publications",
  "multiple-skills",
  "certifications",
  "languages",
  "awards",
] as const;
export type ProfileHighlight = (typeof PROFILE_HIGHLIGHTS)[number];

export const SAMPLE_PROFILE_IDS = [
  "bangladesh",
  "engineering-ai",
  "research-academia",
  "product-design",
  "business-finance",
  "student-grad",
] as const;
export type SampleProfileId = (typeof SAMPLE_PROFILE_IDS)[number];

export interface OnboardingProfileAnswers {
  resumeTrack: ResumeTrack;
  field: JobField;
  country: TargetCountry;
  experienceLevel: ExperienceLevel;
  layoutPreference: LayoutPreference;
  highlights?: readonly ProfileHighlight[];
}

export interface TemplateRecommendationItem {
  preset: CvTemplatePreset;
  score: number;
  matchLabel: "Best match" | "Strong fit";
  reasons: string[];
}

export interface TemplateRecommendationResult {
  topMatches: TemplateRecommendationItem[];
  otherTemplates: CvTemplatePreset[];
  recommendedOverrides: CvStyleOverrides;
  regionalSummary: {
    pageSize: "A4" | "Letter";
    photoPolicy: string;
    atsGuidance: string;
  };
  regionalTips: string[];
  suggestedSections: CvSectionType[];
  sampleProfileId: SampleProfileId;
}

export const DEFAULT_ONBOARDING_ANSWERS: OnboardingProfileAnswers = {
  resumeTrack: "professional",
  field: "engineering-ai",
  country: "bd",
  experienceLevel: "mid",
  layoutPreference: "no-preference",
  highlights: ["projects", "multiple-skills"],
};

export function pickSampleProfileId(
  answers: Pick<OnboardingProfileAnswers, "resumeTrack" | "field"> & { country?: TargetCountry },
): SampleProfileId {
  if (
    answers.resumeTrack === "academic" ||
    answers.field === "research-academia"
  ) {
    return "research-academia";
  }
  if (answers.resumeTrack === "student") {
    return "student-grad";
  }
  if (
    answers.resumeTrack === "executive" ||
    answers.field === "business-finance"
  ) {
    return "business-finance";
  }
  if (answers.field === "product-design") {
    return "product-design";
  }
  if (answers.country === "bd") return "bangladesh";
  return "engineering-ai";
}

export function buildSuggestedSections(
  answers: OnboardingProfileAnswers,
): CvSectionType[] {
  const base: CvSectionType[] = (() => {
    if (
      answers.resumeTrack === "academic" ||
      answers.field === "research-academia"
    ) {
      return [
        "summary",
        "education",
        "publications",
        "experience",
        "projects",
        "awards",
        "skills",
      ];
    }
    if (answers.resumeTrack === "student") {
      return ["summary", "education", "projects", "skills", "experience"];
    }
    if (answers.resumeTrack === "executive") {
      return ["summary", "experience", "education", "skills", "awards"];
    }
    if (answers.field === "engineering-ai") {
      return ["summary", "experience", "projects", "skills", "education"];
    }
    if (answers.field === "product-design") {
      return ["summary", "experience", "projects", "skills", "education"];
    }
    return ["summary", "experience", "skills", "education"];
  })();

  const result: CvSectionType[] = [...base];
  const extras = new Set(answers.highlights ?? []);

  const appendUnique = (type: CvSectionType) => {
    if (!result.includes(type)) {
      result.push(type);
    }
  };

  if (extras.has("projects")) appendUnique("projects");
  if (extras.has("publications")) appendUnique("publications");
  if (extras.has("certifications")) appendUnique("certifications");
  if (extras.has("languages")) appendUnique("languages");
  if (extras.has("awards")) appendUnique("awards");

  return result;
}

function buildRegionalConfig(answers: OnboardingProfileAnswers): {
  recommendedOverrides: CvStyleOverrides;
  regionalSummary: TemplateRecommendationResult["regionalSummary"];
  regionalTips: string[];
} {
  const isAcademic =
    answers.resumeTrack === "academic" ||
    answers.field === "research-academia";

  const market = getApplicationMarket(answers.country);
  if (market) {
    return {
      recommendedOverrides: {
        ...getMarketStyleOverrides(market.id),
        ...(isAcademic ? { entryStyle: "academic", showPageNumbers: true } : {}),
      },
      regionalSummary: {
        pageSize: market.pageSize,
        photoPolicy: market.photoGuidance,
        atsGuidance: "Single-column for application portals; two-column for direct sharing when accepted.",
      },
      regionalTips: [...market.tips, "The one-page gallery is an example. Your own CV can use additional pages."],
    };
  }

  const pageSize: "A4" | "Letter" =
    answers.country === "us-ca" ? "Letter" : "A4";

  const photoPolicy =
    answers.country === "us-ca" || answers.country === "uk-ie"
      ? "Photo hidden by default (standard norm)"
      : answers.country === "eu-dach"
        ? "Photo optional (supported in Design → Photo)"
        : "Photo optional (clean text default)";

  const atsGuidance =
    answers.country === "us-ca" || answers.country === "uk-ie"
      ? "Strict ATS single-column or structured mix recommended"
      : answers.country === "eu-dach"
        ? "Structured 2-column & clean classic layouts both widely accepted"
        : "Clean scannable ATS hierarchy recommended";

  const recommendedOverrides: CvStyleOverrides = {
    pageSize,
    dateFormat: "MMM YYYY",
    showPhoto: false,
    ...(isAcademic ? { entryStyle: "academic", showPageNumbers: true } : {}),
  };

  const regionalTips: string[] = [];
  if (answers.country === "us-ca") {
    regionalTips.push(
      "US & Canada standard: US Letter (8.5 × 11 in) paper with profile photo disabled.",
    );
    regionalTips.push(
      "Single-column and structured linear layouts score best with US enterprise ATS parsers.",
    );
  } else if (answers.country === "uk-ie") {
    regionalTips.push(
      "UK & Ireland standard: A4 paper with profile photo disabled and concise quantified bullets.",
    );
    regionalTips.push(
      "Keep 1–2 pages with clean reverse-chronological dates (MMM YYYY).",
    );
  } else if (answers.country === "eu-dach") {
    regionalTips.push(
      "EU / DACH standard: A4 paper; optional headshot can be turned on anytime in Design → Photo.",
    );
    regionalTips.push(
      "Both structured two-column sidebars and crisp single-column layouts are common across European employers.",
    );
  } else {
    regionalTips.push(
      "International / APAC standard: A4 paper with clean scannable headings and clear dates.",
    );
    regionalTips.push(
      "Include key languages or certifications if targeting cross-border roles.",
    );
  }

  if (isAcademic) {
    regionalTips.push(
      "Academic track: Education and Publications are placed near the top with page numbers enabled.",
    );
  } else if (answers.resumeTrack === "student") {
    regionalTips.push(
      "Student / Entry-level track: Education and Projects are prioritized above work history.",
    );
  } else if (answers.resumeTrack === "executive") {
    regionalTips.push(
      "Executive track: Emphasizes leadership scope, refined serif/navy typography, and clear visual hierarchy.",
    );
  }

  return {
    recommendedOverrides,
    regionalSummary: { pageSize, photoPolicy, atsGuidance },
    regionalTips,
  };
}

function scoreTemplateForAnswers(
  preset: CvTemplatePreset,
  answers: OnboardingProfileAnswers,
): { score: number; reasons: string[] } {
  let score = 50;
  const reasons: string[] = [];
  const isSidebar =
    preset.layout === "sidebar-left" || preset.layout === "sidebar-right";

  // 1. Resume Track
  if (answers.resumeTrack === "academic") {
    if (
      preset.id === "classic-academic" ||
      preset.id === "academic-minimal"
    ) {
      score += 38;
      reasons.push(
        "Purpose-built serif hierarchy and crisp dividers tailored for academic CVs",
      );
    } else if (preset.id === "alder-serif") {
      score += 28;
      reasons.push(
        "Traditional serif single-column typography well-suited for research and faculty roles",
      );
    } else if (
      preset.id === "cadence-editorial" ||
      preset.id === "oxford-banner"
    ) {
      score += 16;
      reasons.push(
        "Structured editorial typography balances publications, grants, and credentials",
      );
    } else if (isSidebar && answers.layoutPreference !== "modern-sidebar") {
      score -= 14;
    }
  } else if (answers.resumeTrack === "executive") {
    if (
      preset.id === "oxford-banner" ||
      preset.id === "alder-serif" ||
      preset.id === "classic-clean"
    ) {
      score += 30;
      reasons.push(
        "Authoritative typography and generous whitespace crafted for senior leadership",
      );
    } else if (
      preset.id === "solstice-aside" ||
      preset.id === "cadence-editorial" ||
      preset.id === "keystone-grid"
    ) {
      score += 22;
      reasons.push(
        "Refined executive visual hierarchy separating strategy narrative from credentials",
      );
    }
  } else if (answers.resumeTrack === "student") {
    if (
      preset.id === "classic-clean" ||
      preset.id === "quartz-framed" ||
      preset.id === "keystone-grid" ||
      preset.id === "monolith-plex"
    ) {
      score += 26;
      reasons.push(
        "Compact, high-scannability structure helps education and projects fit cleanly on one page",
      );
    } else if (preset.id === "nordic-split" || preset.id === "harbor-rail") {
      score += 18;
      reasons.push(
        "Dedicated skills and education grouping highlights technical coursework alongside projects",
      );
    }
  } else {
    // professional
    if (
      preset.id === "classic-clean" ||
      preset.id === "keystone-grid" ||
      preset.id === "oxford-banner" ||
      preset.id === "quartz-framed" ||
      preset.id === "nordic-split"
    ) {
      score += 18;
      reasons.push(
        "Balanced industry layout designed for rapid recruiter scanning",
      );
    } else if (preset.id === "harbor-rail" || preset.id === "beacon-aside") {
      score += 12;
    }
  }

  // 2. Job Field
  if (answers.field === "engineering-ai") {
    if (
      preset.id === "monolith-plex" ||
      preset.id === "verge-mono" ||
      preset.id === "quartz-framed"
    ) {
      score += 24;
      reasons.push(
        "Clean technical typography highlights projects, architectures, and grouped skill stacks",
      );
    } else if (
      preset.id === "classic-clean" ||
      preset.id === "foundry-aside" ||
      preset.id === "keystone-grid" ||
      preset.id === "classic-academic"
    ) {
      score += 16;
      reasons.push(
        "Clear section structure showcases engineering impact alongside multi-group technical skills",
      );
    }
  } else if (answers.field === "research-academia") {
    if (
      preset.id === "classic-academic" ||
      preset.id === "academic-minimal" ||
      preset.id === "alder-serif"
    ) {
      score += 28;
      reasons.push(
        "Ideal single-column flow for publications, citations, and multi-page research history",
      );
    } else if (preset.id === "cadence-editorial") {
      score += 14;
    }
  } else if (answers.field === "product-design") {
    if (
      preset.id === "studio-rail" ||
      preset.id === "nordic-split" ||
      preset.id === "atelier-rail" ||
      preset.id === "keystone-grid"
    ) {
      score += 26;
      reasons.push(
        "Modern editorial proportions showcase portfolio case studies and craft",
      );
    } else if (preset.id === "canopy-rail" || preset.id === "harbor-rail") {
      score += 18;
      reasons.push(
        "Distinct visual tone with a structured credentials rail for product & design teams",
      );
    }
  } else if (answers.field === "business-finance") {
    if (
      preset.id === "oxford-banner" ||
      preset.id === "alder-serif" ||
      preset.id === "classic-clean"
    ) {
      score += 24;
      reasons.push(
        "Conservative, crisp styling favored by finance, consulting, and strategy teams",
      );
    } else if (
      preset.id === "solstice-aside" ||
      preset.id === "cadence-editorial"
    ) {
      score += 16;
    }
  } else if (answers.field === "healthcare-operations") {
    if (
      preset.id === "classic-clean" ||
      preset.id === "oxford-banner" ||
      preset.id === "alder-serif" ||
      preset.id === "keystone-grid"
    ) {
      score += 20;
      reasons.push(
        "Clear linear structure keeps licenses, credentials, and operational impact easy to verify",
      );
    }
  } else {
    if (
      preset.id === "classic-clean" ||
      preset.id === "keystone-grid" ||
      preset.id === "oxford-banner" ||
      preset.id === "harbor-rail"
    ) {
      score += 14;
    }
  }

  // 3. Country / Region ATS & layout norms
  const market = getApplicationMarket(answers.country);
  if (market?.templateIds.includes(preset.id)) {
    const specializedTrack = answers.resumeTrack === "academic" || answers.resumeTrack === "executive";
    score += preset.id === market.templateIds[0] ? (specializedTrack ? 16 : 56) : 12;
    reasons.unshift(`Curated for ${market.name} applications with ${market.pageSize} paper`);
  }
  if (answers.country === "us-ca" || answers.country === "uk-ie") {
    if (preset.atsCompatibility === "strict") {
      score += 18;
      if (preset.layout === "classic") {
        score += 6;
      }
      reasons.push(
        answers.country === "us-ca"
          ? "Strict ATS reading order aligned with US & Canada recruiting pipelines"
          : "Strict ATS compatibility well-matched to UK & Ireland hiring norms",
      );
    } else if (answers.layoutPreference !== "modern-sidebar") {
      score -= 8;
    }
  } else if (answers.country === "eu-dach") {
    if (
      answers.layoutPreference !== "ats-first" &&
      (preset.layout === "header-two-column" || isSidebar)
    ) {
      score += 12;
      reasons.push(
        "Structured two-column balance popular across European & DACH employers",
      );
    } else if (preset.atsCompatibility === "strict") {
      score += 8;
    }
  } else {
    if (preset.atsCompatibility === "strict") {
      score += 10;
      reasons.push(
        "Strict ATS reading order travels reliably across international job boards",
      );
    }
  }

  // 4. Experience Level
  if (answers.experienceLevel === "entry") {
    if (
      preset.id === "classic-clean" ||
      preset.id === "quartz-framed" ||
      preset.id === "monolith-plex" ||
      preset.id === "keystone-grid"
    ) {
      score += 8;
    }
  } else if (
    answers.experienceLevel === "senior" ||
    answers.experienceLevel === "lead"
  ) {
    if (
      preset.id === "oxford-banner" ||
      preset.id === "alder-serif" ||
      preset.id === "keystone-grid" ||
      preset.id === "solstice-aside" ||
      preset.id === "classic-academic"
    ) {
      score += 8;
    }
  }

  // 5. Explicit Layout Preference (highest direct priority)
  if (answers.layoutPreference === "ats-first") {
    if (preset.layout === "classic") {
      score += 34;
      reasons.unshift(
        "Single-column linear layout for maximum ATS parser reliability",
      );
    } else if (preset.layout === "header-two-column") {
      score += 8;
    } else {
      score -= 28;
    }
  } else if (answers.layoutPreference === "balanced") {
    if (preset.layout === "header-two-column") {
      score += 34;
      reasons.unshift(
        "Full-width header over a balanced two-column mix with strict ATS DOM order",
      );
    } else if (preset.layout === "classic") {
      score += 6;
    }
  } else if (answers.layoutPreference === "modern-sidebar") {
    if (isSidebar) {
      score += 36;
      reasons.unshift(
        "Dedicated tinted sidebar separates skills & credentials from your career narrative",
      );
    } else if (preset.layout === "header-two-column") {
      score += 8;
    }
  }

  // Deduplicate and cap reasons cleanly to 2–3 concise bullets
  const uniqueReasons = Array.from(new Set(reasons)).slice(0, 3);
  if (uniqueReasons.length === 0) {
    uniqueReasons.push(preset.summary);
  }

  return { score, reasons: uniqueReasons };
}

/**
 * Deterministic, zero-AI template & regional format recommendation engine.
 * Scores every original template reproducibly and returns top 3 suggestions
 * alongside all remaining templates so users are never bound to the suggestion.
 */
export function recommendTemplates(
  answers: OnboardingProfileAnswers,
): TemplateRecommendationResult {
  const templates = listTemplates();
  const scored = templates
    .map((preset, index) => {
      const { score, reasons } = scoreTemplateForAnswers(preset, answers);
      return { preset, score, reasons, index };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index);

  const topMatches: TemplateRecommendationItem[] = scored
    .slice(0, 3)
    .map((item, idx) => ({
      preset: item.preset,
      score: item.score,
      matchLabel: idx === 0 ? "Best match" : "Strong fit",
      reasons: item.reasons,
    }));

  const topIds = new Set(topMatches.map((m) => m.preset.id));
  const otherTemplates = templates.filter((t) => !topIds.has(t.id));

  const { recommendedOverrides, regionalSummary, regionalTips } =
    buildRegionalConfig(answers);

  return {
    topMatches,
    otherTemplates,
    recommendedOverrides,
    regionalSummary,
    regionalTips,
    suggestedSections: buildSuggestedSections(answers),
    sampleProfileId: pickSampleProfileId(answers),
  };
}
