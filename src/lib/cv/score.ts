import {
  analyzeJobDescription,
  matchKeywordsAgainstCv,
} from "./keywords";
import { CURRENT_CV_POLICY_VERSION, CV_POLICY_V1 } from "./policy";
import { countWords, renderCvToPlainText } from "./render-text";
import type { CvDocument, CvSectionType } from "./schema";
import {
  getTemplateOrDefault,
  type AtsCompatibilityTier,
} from "./templates";
import { extractMetricsFromText, validateCv } from "./validate";

export interface ScoreCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface CvScoreResult {
  overall: number;
  policyVersion: string;
  rubricDeterministic: {
    keywordMatch: number | null;
    atsCompliance: number;
  };
  breakdown: {
    keywordCoverage: {
      score: number | null;
      matched: string[];
      missingRequired: string[];
      missingPreferred: string[];
      totalExtracted: number;
    };
    completeness: {
      score: number;
      checks: ScoreCheck[];
    };
    length: {
      score: number;
      wordCount: number;
      bulletCount: number;
      estimatedPages: number;
      targetPages: 1 | 2;
    };
    ats: {
      score: number;
      atsCompatibility: AtsCompatibilityTier;
      checks: ScoreCheck[];
    };
  };
}

export interface ScoreCvOptions {
  jobDescription?: string;
  targetPages?: 1 | 2;
  templateId?: string;
}

const RECOGNIZED_ATS_TITLES: Record<CvSectionType, readonly string[]> = {
  summary: ["summary", "professional summary", "profile", "executive summary", "about"],
  experience: [
    "experience",
    "work experience",
    "professional experience",
    "employment",
    "employment history",
    "career history",
  ],
  education: ["education", "academic background", "academics"],
  skills: [
    "skills",
    "technical skills",
    "core competencies",
    "technologies",
    "skills & technologies",
  ],
  projects: ["projects", "selected projects", "key projects", "personal projects"],
  certifications: ["certifications", "certificates", "licenses & certifications"],
  publications: ["publications", "selected publications", "papers"],
  languages: ["languages"],
  awards: ["awards", "honors & awards", "honors", "achievements"],
  volunteering: ["volunteering", "volunteer experience", "community involvement", "leadership"],
  custom: [],
};

const ISO_LIKE_DATE_RE = /^(?:\d{4}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?|present)$/i;

export function scoreCv(
  doc: CvDocument,
  options?: ScoreCvOptions,
): CvScoreResult {
  const targetPages: 1 | 2 = options?.targetPages ?? 1;
  const preset = getTemplateOrDefault(options?.templateId);

  // 1. Keyword coverage (deterministic when jobDescription is provided)
  let keywordScore: number | null = null;
  let matchedTerms: string[] = [];
  let missingRequired: string[] = [];
  let missingPreferred: string[] = [];
  let totalExtracted = 0;

  if (options?.jobDescription && options.jobDescription.trim().length > 0) {
    const jd = analyzeJobDescription(options.jobDescription);
    totalExtracted = jd.keywords.length;
    const matchResult = matchKeywordsAgainstCv(doc, jd.keywords);
    keywordScore = matchResult.coverageScore;
    matchedTerms = matchResult.matched.map((m) => m.keyword.term);
    missingRequired = matchResult.missingRequired.map((k) => k.term);
    missingPreferred = matchResult.missingPreferred.map((k) => k.term);
  }

  // 2. Completeness checks
  const visibleSections = doc.sections.filter((s) => s.visible !== false);
  const hasVisibleEntries = (type: CvSectionType): boolean =>
    visibleSections.some(
      (s) => s.type === type && s.entries.some((e) => !e.hidden),
    );

  let totalBullets = 0;
  let quantifiedBullets = 0;
  for (const section of visibleSections) {
    if (
      section.type === "experience" ||
      section.type === "projects" ||
      section.type === "volunteering" ||
      section.type === "custom"
    ) {
      for (const entry of section.entries) {
        if (entry.hidden) continue;
        for (const bullet of entry.bullets) {
          if (!bullet.trim()) continue;
          totalBullets += 1;
          if (extractMetricsFromText(bullet).length > 0) {
            quantifiedBullets += 1;
          }
        }
      }
    }
  }

  const completenessChecks: ScoreCheck[] = [
    {
      id: "contact-basics",
      label: "Contact basics present",
      passed:
        doc.basics.fullName.trim().length > 0 &&
        doc.basics.email.trim().length > 0 &&
        Boolean(doc.basics.phone?.trim() || doc.basics.location?.trim() || doc.basics.links.length > 0),
      detail: "Full name, email, and at least one phone/location/link field populated.",
    },
    {
      id: "summary-or-headline",
      label: "Headline or summary present",
      passed:
        Boolean(doc.basics.headline?.trim()) || hasVisibleEntries("summary"),
      detail: "Provides immediate role framing at top of CV.",
    },
    {
      id: "career-evidence",
      label: "Experience or projects populated",
      passed:
        (hasVisibleEntries("experience") || hasVisibleEntries("projects")) &&
        totalBullets >= 3,
      detail: `Found ${totalBullets} achievement bullets across visible experience/project entries.`,
    },
    {
      id: "quantified-outcomes",
      label: "Quantified outcomes included",
      passed: totalBullets > 0 && quantifiedBullets / totalBullets >= 0.25,
      detail: `${quantifiedBullets} of ${totalBullets} bullets include concrete metrics.`,
    },
    {
      id: "education-present",
      label: "Education section populated",
      passed: hasVisibleEntries("education"),
      detail: "Includes degree and institution history.",
    },
    {
      id: "skills-present",
      label: "Skills section populated",
      passed: hasVisibleEntries("skills"),
      detail: "Includes categorized technical or domain skills.",
    },
  ];

  const passedCompleteness = completenessChecks.filter((c) => c.passed).length;
  const completenessScore = Math.round(
    (passedCompleteness / completenessChecks.length) * 100,
  );

  // 3. Length & pacing score
  const plainText = renderCvToPlainText(doc);
  const wordCount = countWords(plainText);
  const estimatedPages = Math.max(
    1,
    Math.ceil(wordCount / CV_POLICY_V1.constraints.maxWordsOnePage),
  );

  const idealMin = targetPages === 1 ? 220 : 500;
  const idealMax =
    targetPages === 1
      ? CV_POLICY_V1.constraints.maxWordsOnePage
      : CV_POLICY_V1.constraints.maxWordsTwoPages;

  let lengthScore = 100;
  if (wordCount === 0) {
    lengthScore = 0;
  } else if (wordCount < idealMin) {
    lengthScore = Math.max(25, Math.round((wordCount / idealMin) * 100));
  } else if (wordCount > idealMax) {
    const overageRatio = (wordCount - idealMax) / idealMax;
    lengthScore = Math.max(20, Math.round(100 - overageRatio * 120));
  }

  // 4. ATS compliance score
  const validation = validateCv(doc, { targetPages });
  const nonStandardHeadings = visibleSections.filter((sec) => {
    if (sec.type === "custom") return false;
    const allowed = RECOGNIZED_ATS_TITLES[sec.type];
    return !allowed.includes(sec.title.trim().toLowerCase());
  });

  const allDates: string[] = [];
  for (const sec of visibleSections) {
    for (const entry of sec.entries) {
      if (entry.hidden) continue;
      if ("startDate" in entry && entry.startDate) allDates.push(entry.startDate);
      if ("endDate" in entry && entry.endDate) allDates.push(entry.endDate);
      if ("issueDate" in entry && entry.issueDate) allDates.push(entry.issueDate);
      if ("date" in entry && entry.date) allDates.push(entry.date);
    }
  }
  const datesConsistent =
    allDates.length === 0 || allDates.every((d) => ISO_LIKE_DATE_RE.test(d.trim()));

  const hasRawHtml = validation.issues.some(
    (i) => i.code === "RAW_HTML_DETECTED",
  );

  const atsChecks: ScoreCheck[] = [
    {
      id: "ats-contact-header",
      label: "Parseable contact details in header",
      passed:
        doc.basics.fullName.trim().length > 0 &&
        doc.basics.email.trim().length > 0,
      detail: "Name and email sit in top-level basics.",
    },
    {
      id: "ats-standard-headings",
      label: "Standard ATS section headings",
      passed: nonStandardHeadings.length === 0,
      detail:
        nonStandardHeadings.length === 0
          ? "All standard sections use ATS-recognized headings."
          : `Non-standard headings: ${nonStandardHeadings.map((s) => `"${s.title}"`).join(", ")}.`,
    },
    {
      id: "ats-date-format",
      label: "Consistent machine-readable dates",
      passed: datesConsistent,
      detail: datesConsistent
        ? "Dates follow YYYY or YYYY-MM format."
        : "Use consistent YYYY or YYYY-MM dates across entries.",
    },
    {
      id: "ats-clean-markup",
      label: "Free of raw HTML and schema errors",
      passed: validation.valid && !hasRawHtml,
      detail:
        validation.valid && !hasRawHtml
          ? "Clean structured text with zero blocking violations."
          : "Resolve validation errors or remove raw HTML tags.",
    },
    {
      id: "ats-layout-tier",
      label: "Single-column or linear-DOM layout",
      passed: preset.atsCompatibility === "strict",
      detail: preset.atsNote,
    },
  ];

  const atsWeights: Record<string, number> = {
    "ats-contact-header": 25,
    "ats-standard-headings": 20,
    "ats-date-format": 20,
    "ats-clean-markup": 20,
    "ats-layout-tier": 15,
  };

  let atsScore = 0;
  for (const check of atsChecks) {
    if (check.passed) {
      atsScore += atsWeights[check.id] ?? 0;
    }
  }

  // Overall deterministic score
  const overall =
    keywordScore !== null
      ? Math.round(
          keywordScore * 0.4 +
            completenessScore * 0.25 +
            lengthScore * 0.15 +
            atsScore * 0.2,
        )
      : Math.round(
          completenessScore * 0.45 + lengthScore * 0.25 + atsScore * 0.3,
        );

  return {
    overall,
    policyVersion: CURRENT_CV_POLICY_VERSION,
    rubricDeterministic: {
      keywordMatch: keywordScore,
      atsCompliance: atsScore,
    },
    breakdown: {
      keywordCoverage: {
        score: keywordScore,
        matched: matchedTerms,
        missingRequired,
        missingPreferred,
        totalExtracted,
      },
      completeness: {
        score: completenessScore,
        checks: completenessChecks,
      },
      length: {
        score: lengthScore,
        wordCount,
        bulletCount: totalBullets,
        estimatedPages,
        targetPages,
      },
      ats: {
        score: atsScore,
        atsCompatibility: preset.atsCompatibility,
        checks: atsChecks,
      },
    },
  };
}
