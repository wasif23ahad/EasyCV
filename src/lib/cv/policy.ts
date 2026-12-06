export const CURRENT_CV_POLICY_VERSION = "1.0.0" as const;

export type RubricScorer = "easycv" | "ai";

export type RubricDimensionId =
  | "keyword_match"
  | "relevant_experience"
  | "impact"
  | "readability"
  | "ats_compliance";

export interface RubricDimension {
  id: RubricDimensionId;
  label: string;
  weight: number;
  scoredBy: RubricScorer;
  criteria: readonly string[];
}

export interface CvPolicyConstraints {
  maxWordsOnePage: number;
  maxWordsTwoPages: number;
  maxSummaryWords: number;
  minBulletWords: number;
  maxBulletWords: number;
  maxBulletsPerEntry: number;
  forbidFirstPersonPronouns: boolean;
  bannedPhrases: readonly string[];
  weakLeadPhrases: readonly string[];
}

export interface CvPolicyDocument {
  version: string;
  updatedAt: string;
  title: string;
  principles: {
    truthfulness: readonly string[];
    targeting: readonly string[];
    bulletWriting: readonly string[];
    structure: readonly string[];
    atsRules: readonly string[];
  };
  constraints: CvPolicyConstraints;
  rubric: readonly RubricDimension[];
}

export const CV_POLICY_V1: CvPolicyDocument = {
  version: CURRENT_CV_POLICY_VERSION,
  updatedAt: "2026-12-06",
  title: "EasyCV Tailoring & Writing Policy v1",
  principles: {
    truthfulness: [
      "The Master CV is the single source of truth. Never invent employers, roles, degrees, certifications, projects, tools, or dates.",
      "Every tailored entry derived from the Master CV must preserve its exact sourceEntryId.",
      "Company names, job titles, institutions, degrees, and dates on sourced entries are immutable facts and must match their Master CV source entry.",
      "Every number, percentage, currency amount, or multiplier in a tailored bullet must appear in that source entry's Master CV text.",
      "Reframe, reorder, condense, or omit facts to match a target role, but never extrapolate unstated metrics or claim skills absent from the Master CV.",
    ],
    targeting: [
      "Prioritize Master CV entries and bullets most relevant to the target job description.",
      "Mirror exact terminology from the job description only where the candidate genuinely holds that skill or experience in the Master CV.",
      "Keep the summary focused on role alignment, core strengths, and verifiable scope in 3 sentences or fewer.",
      "Select 1 page for early-to-mid career profiles (roughly up to 550 words) and at most 2 pages for senior, academic, or extensive histories (up to 1050 words).",
    ],
    bulletWriting: [
      "Start each bullet with a concrete past-tense action verb (or present tense for current roles).",
      "Follow Situation/Action -> Result structure: state what was built or improved, how, and the measurable or concrete outcome.",
      "Keep each bullet concise (6 to 38 words) and focused on a single achievement rather than a laundry list of duties.",
      "Avoid first-person pronouns (I, me, my, we, our), empty buzzwords, and passive duty prefixes such as 'Responsible for'.",
      "Use light inline formatting (**bold** or *italic*) sparingly; plain readable prose beats heavy bolding.",
    ],
    structure: [
      "Include complete contact basics: full name, email, and relevant professional links.",
      "Include core sections (Experience or Projects, Education, and Skills) ordered with the strongest evidence for the target role first.",
      "Group skills into clear categories (for example Languages, Backend, Infrastructure) rather than unorganized walls of keywords.",
      "Keep date formatting consistent across all entries (YYYY-MM or YYYY, with 'Present' / isCurrent for active roles).",
    ],
    atsRules: [
      "Use recognizable section titles (Experience, Education, Skills, Projects, Certifications) so applicant tracking systems classify sections accurately.",
      "Prefer single-column ('classic') layouts when applying through strict or legacy ATS portals; sidebar layouts are flagged for modern ATS parsers only.",
      "Never embed raw HTML tags, ASCII art, tables, or invisible keyword stuffing.",
      "Place contact details in the document basics rather than burying them inside body bullets.",
    ],
  },
  constraints: {
    maxWordsOnePage: 550,
    maxWordsTwoPages: 1050,
    maxSummaryWords: 90,
    minBulletWords: 6,
    maxBulletWords: 38,
    maxBulletsPerEntry: 7,
    forbidFirstPersonPronouns: true,
    bannedPhrases: [
      "results-driven",
      "hardworking",
      "hard-working",
      "go-getter",
      "synergy",
      "thought leader",
      "rockstar",
      "ninja",
      "guru",
      "wizard",
      "dynamic professional",
      "track record of success",
      "proven track record",
      "references available upon request",
      "think outside the box",
      "detail-oriented team player",
    ],
    weakLeadPhrases: [
      "responsible for",
      "duties included",
      "tasked with",
      "helped with",
      "worked on",
    ],
  },
  rubric: [
    {
      id: "keyword_match",
      label: "Keyword match",
      weight: 30,
      scoredBy: "easycv",
      criteria: [
        "Coverage of required and preferred keywords extracted from the job description.",
        "Keywords appear naturally in experience, projects, or categorized skills.",
      ],
    },
    {
      id: "relevant_experience",
      label: "Relevant experience",
      weight: 25,
      scoredBy: "ai",
      criteria: [
        "Selected roles, projects, and bullets directly map to the target role's responsibilities and seniority.",
        "Irrelevant or low-signal Master CV bullets are trimmed or deprioritized.",
      ],
    },
    {
      id: "impact",
      label: "Impact",
      weight: 20,
      scoredBy: "ai",
      criteria: [
        "Bullets emphasize concrete outcomes, scope, and verifiable metrics from the Master CV rather than generic duties.",
        "Strong action verbs and clear ownership.",
      ],
    },
    {
      id: "readability",
      label: "Readability",
      weight: 15,
      scoredBy: "ai",
      criteria: [
        "Crisp, scannable bullets within word limits, clear hierarchy, and zero cliché filler.",
        "Summary and section order let a recruiter grasp fit within 10 seconds.",
      ],
    },
    {
      id: "ats_compliance",
      label: "ATS compliance",
      weight: 10,
      scoredBy: "easycv",
      criteria: [
        "Complete contact basics, standard section headings, consistent dates, and no raw HTML or policy violations.",
        "Template layout compatibility noted clearly.",
      ],
    },
  ],
};

export function getCvPolicy(): CvPolicyDocument {
  return CV_POLICY_V1;
}

export interface RubricScoreInputs {
  keywordMatch: number;
  relevantExperience: number;
  impact: number;
  readability: number;
  atsCompliance: number;
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

export function combineRubricScores(inputs: RubricScoreInputs): number {
  const byId: Record<RubricDimensionId, number> = {
    keyword_match: clampScore(inputs.keywordMatch),
    relevant_experience: clampScore(inputs.relevantExperience),
    impact: clampScore(inputs.impact),
    readability: clampScore(inputs.readability),
    ats_compliance: clampScore(inputs.atsCompliance),
  };

  let weightedSum = 0;
  let totalWeight = 0;
  for (const dim of CV_POLICY_V1.rubric) {
    weightedSum += byId[dim.id] * dim.weight;
    totalWeight += dim.weight;
  }

  return totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10) / 10 : 0;
}

export function renderPolicyMarkdown(
  policy: CvPolicyDocument = CV_POLICY_V1,
): string {
  const lines: string[] = [
    `# ${policy.title}`,
    "",
    `Policy version: \`${policy.version}\` (updated ${policy.updatedAt})`,
    "",
    "## 1. Truthfulness & Provenance (Blocking Rules)",
    ...policy.principles.truthfulness.map((item) => `- ${item}`),
    "",
    "## 2. Role Targeting",
    ...policy.principles.targeting.map((item) => `- ${item}`),
    "",
    "## 3. Bullet Writing",
    ...policy.principles.bulletWriting.map((item) => `- ${item}`),
    "",
    "## 4. Document Structure",
    ...policy.principles.structure.map((item) => `- ${item}`),
    "",
    "## 5. ATS Rules",
    ...policy.principles.atsRules.map((item) => `- ${item}`),
    "",
    "## 6. Quantitative Constraints",
    `- Target length: <= ${policy.constraints.maxWordsOnePage} words (1 page) or <= ${policy.constraints.maxWordsTwoPages} words (2 pages)`,
    `- Summary length: <= ${policy.constraints.maxSummaryWords} words`,
    `- Bullet length: ${policy.constraints.minBulletWords}–${policy.constraints.maxBulletWords} words (max ${policy.constraints.maxBulletsPerEntry} bullets per entry)`,
    `- Banned phrases: ${policy.constraints.bannedPhrases.map((p) => `"${p}"`).join(", ")}`,
    "",
    "## 7. Scoring Rubric (100 Points Total)",
    "",
    "| Dimension | Weight | Scored By | Criteria |",
    "|---|---:|---|---|",
    ...policy.rubric.map(
      (dim) =>
        `| ${dim.label} | ${dim.weight} | ${dim.scoredBy === "easycv" ? "EasyCV (deterministic)" : "The AI"} | ${dim.criteria.join(" ")} |`,
    ),
  ];

  return lines.join("\n");
}
