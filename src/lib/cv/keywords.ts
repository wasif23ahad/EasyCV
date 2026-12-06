import { stripInlineFormatting } from "./render-text";
import type { CvDocument, CvSection } from "./schema";

export type KeywordCategory = "skill" | "tool" | "methodology" | "domain";
export type KeywordImportance = "required" | "preferred" | "general";

export interface ExtractedKeyword {
  term: string;
  normalized: string;
  aliases: readonly string[];
  category: KeywordCategory;
  importance: KeywordImportance;
  frequency: number;
  weight: number;
}

export interface JobDescriptionAnalysis {
  keywords: ExtractedKeyword[];
  requiredKeywords: string[];
  preferredKeywords: string[];
  minimumYearsExperience: number | null;
}

export interface KeywordMatchDetail {
  keyword: ExtractedKeyword;
  sections: string[];
}

export interface CvKeywordMatchResult {
  matched: KeywordMatchDetail[];
  missingRequired: ExtractedKeyword[];
  missingPreferred: ExtractedKeyword[];
  missingGeneral: ExtractedKeyword[];
  coverageScore: number;
}

interface LexiconEntry {
  canonical: string;
  category: KeywordCategory;
  aliases?: readonly string[];
}

const CURATED_LEXICON: readonly LexiconEntry[] = [
  // Languages
  { canonical: "TypeScript", category: "skill", aliases: ["ts"] },
  { canonical: "JavaScript", category: "skill", aliases: ["js", "ecmascript", "es6"] },
  { canonical: "Python", category: "skill" },
  { canonical: "Go", category: "skill", aliases: ["golang"] },
  { canonical: "Rust", category: "skill" },
  { canonical: "Java", category: "skill" },
  { canonical: "Kotlin", category: "skill" },
  { canonical: "Swift", category: "skill" },
  { canonical: "C#", category: "skill", aliases: ["csharp", "c-sharp"] },
  { canonical: "C++", category: "skill", aliases: ["cpp"] },
  { canonical: "C", category: "skill" },
  { canonical: "PHP", category: "skill" },
  { canonical: "Ruby", category: "skill" },
  { canonical: "Scala", category: "skill" },
  { canonical: "SQL", category: "skill" },
  { canonical: "HTML", category: "skill", aliases: ["html5"] },
  { canonical: "CSS", category: "skill", aliases: ["css3"] },
  { canonical: "Bash", category: "skill", aliases: ["shell scripting"] },

  // Frameworks & Runtimes
  { canonical: "React", category: "skill", aliases: ["react.js", "reactjs"] },
  { canonical: "Next.js", category: "skill", aliases: ["nextjs"] },
  { canonical: "Vue.js", category: "skill", aliases: ["vue", "vuejs"] },
  { canonical: "Nuxt", category: "skill", aliases: ["nuxt.js", "nuxtjs"] },
  { canonical: "Angular", category: "skill" },
  { canonical: "Svelte", category: "skill", aliases: ["sveltekit"] },
  { canonical: "Node.js", category: "skill", aliases: ["nodejs"] },
  { canonical: "Express", category: "skill", aliases: ["express.js", "expressjs"] },
  { canonical: "NestJS", category: "skill", aliases: ["nest.js"] },
  { canonical: "Fastify", category: "skill" },
  { canonical: "FastAPI", category: "skill" },
  { canonical: "Django", category: "skill" },
  { canonical: "Flask", category: "skill" },
  { canonical: "Spring Boot", category: "skill" },
  { canonical: "Ruby on Rails", category: "skill", aliases: ["rails"] },
  { canonical: ".NET", category: "skill", aliases: ["dotnet", "asp.net"] },
  { canonical: "Tailwind CSS", category: "skill", aliases: ["tailwind", "tailwindcss"] },
  { canonical: "React Native", category: "skill" },
  { canonical: "Flutter", category: "skill" },
  { canonical: "Electron", category: "skill" },

  // Data & Storage
  { canonical: "PostgreSQL", category: "tool", aliases: ["postgres"] },
  { canonical: "MySQL", category: "tool" },
  { canonical: "SQLite", category: "tool" },
  { canonical: "MongoDB", category: "tool" },
  { canonical: "Redis", category: "tool" },
  { canonical: "Elasticsearch", category: "tool", aliases: ["opensearch"] },
  { canonical: "DynamoDB", category: "tool" },
  { canonical: "Snowflake", category: "tool" },
  { canonical: "BigQuery", category: "tool" },
  { canonical: "ClickHouse", category: "tool" },
  { canonical: "Kafka", category: "tool", aliases: ["apache kafka"] },
  { canonical: "RabbitMQ", category: "tool" },
  { canonical: "Drizzle", category: "tool", aliases: ["drizzle orm"] },
  { canonical: "Prisma", category: "tool" },
  { canonical: "Supabase", category: "tool" },

  // Cloud, DevOps & Infra
  { canonical: "AWS", category: "tool", aliases: ["amazon web services"] },
  { canonical: "GCP", category: "tool", aliases: ["google cloud", "google cloud platform"] },
  { canonical: "Azure", category: "tool", aliases: ["microsoft azure"] },
  { canonical: "Docker", category: "tool", aliases: ["containers", "containerization"] },
  { canonical: "Kubernetes", category: "tool", aliases: ["k8s"] },
  { canonical: "Terraform", category: "tool" },
  { canonical: "Ansible", category: "tool" },
  { canonical: "CI/CD", category: "methodology", aliases: ["continuous integration", "continuous delivery", "continuous deployment"] },
  { canonical: "GitHub Actions", category: "tool" },
  { canonical: "GitLab CI", category: "tool" },
  { canonical: "Linux", category: "tool" },
  { canonical: "Nginx", category: "tool" },
  { canonical: "Cloudflare", category: "tool" },
  { canonical: "Prometheus", category: "tool" },
  { canonical: "Grafana", category: "tool" },
  { canonical: "Datadog", category: "tool" },
  { canonical: "OpenTelemetry", category: "tool", aliases: ["otel"] },

  // APIs, Security & Testing
  { canonical: "REST API", category: "skill", aliases: ["rest", "restful", "rest apis"] },
  { canonical: "GraphQL", category: "skill" },
  { canonical: "gRPC", category: "skill" },
  { canonical: "WebSockets", category: "skill", aliases: ["websocket"] },
  { canonical: "WebRTC", category: "skill" },
  { canonical: "MCP", category: "skill", aliases: ["model context protocol"] },
  { canonical: "OAuth", category: "skill", aliases: ["oauth 2.0", "oauth2", "oidc", "openid connect"] },
  { canonical: "SAML", category: "skill" },
  { canonical: "JWT", category: "skill" },
  { canonical: "Playwright", category: "tool" },
  { canonical: "Cypress", category: "tool" },
  { canonical: "Vitest", category: "tool" },
  { canonical: "Jest", category: "tool" },
  { canonical: "Pytest", category: "tool" },
  { canonical: "Unit Testing", category: "methodology", aliases: ["unit tests"] },
  { canonical: "End-to-End Testing", category: "methodology", aliases: ["e2e testing", "e2e tests"] },
  { canonical: "Test-Driven Development", category: "methodology", aliases: ["tdd"] },

  // Architecture, Product & Domain
  { canonical: "Microservices", category: "domain" },
  { canonical: "Distributed Systems", category: "domain" },
  { canonical: "System Design", category: "domain" },
  { canonical: "Event-Driven Architecture", category: "domain" },
  { canonical: "Data Engineering", category: "domain" },
  { canonical: "ETL", category: "domain", aliases: ["elt", "data pipelines"] },
  { canonical: "Machine Learning", category: "domain", aliases: ["ml"] },
  { canonical: "Accessibility", category: "domain", aliases: ["a11y", "wcag"] },
  { canonical: "Performance Optimization", category: "domain" },
  { canonical: "Security", category: "domain", aliases: ["application security", "appsec"] },
  { canonical: "SOC 2", category: "domain", aliases: ["soc2"] },
  { canonical: "GDPR", category: "domain" },
  { canonical: "HIPAA", category: "domain" },
  { canonical: "Agile", category: "methodology" },
  { canonical: "Scrum", category: "methodology" },
  { canonical: "Kanban", category: "methodology" },
  { canonical: "Product Management", category: "domain" },
  { canonical: "A/B Testing", category: "methodology", aliases: ["experimentation"] },
  { canonical: "Figma", category: "tool" },
  { canonical: "Design Systems", category: "domain", aliases: ["design system"] },
];

const STOPWORDS = new Set([
  "a", "about", "above", "across", "after", "all", "also", "am", "an", "and",
  "any", "apply", "are", "around", "as", "at", "be", "because", "been",
  "before", "being", "below", "benefits", "best", "between", "bonus", "both",
  "bring", "build", "building", "but", "by", "can", "candidate", "candidates",
  "care", "career", "closely", "collaborate", "collaboration", "comfortable",
  "communication", "company", "compensation", "competitive", "complex",
  "computer", "core", "create", "creating", "cross-functional", "culture",
  "customer", "customers", "day", "degree", "deliver", "delivering",
  "demonstrated", "department", "description", "desirable", "develop",
  "developer", "developing", "development", "diverse", "do", "does", "drive",
  "driving", "duties", "each", "education", "effective", "employer",
  "employment", "engineer", "engineering", "ensure", "environment", "equal",
  "equivalent", "essential", "etc", "every", "excellent", "excited",
  "experience", "experienced", "familiarity", "fast-paced", "field", "first",
  "flexible", "focus", "for", "from", "full", "full-time", "good", "great",
  "grow", "growing", "growth", "hands-on", "have", "health", "help", "helping",
  "high", "highly", "hiring", "how", "hybrid", "ideal", "ideally", "impact",
  "implement", "implementing", "important", "improve", "improving", "in",
  "include", "including", "individual", "industry", "information", "into",
  "is", "it", "its", "job", "join", "junior", "key", "knowledge", "large",
  "lead", "leading", "learn", "learning", "level", "like", "location",
  "looking", "maintain", "maintaining", "make", "making", "manage", "managing",
  "management", "member", "minimum", "modern", "more", "most", "multiple",
  "must", "need", "needed", "new", "nice", "not", "now", "of", "offer",
  "office", "on", "one", "only", "open", "opportunity", "optional", "or",
  "organization", "other", "our", "out", "over", "own", "ownership", "paid",
  "part", "partner", "passion", "passionate", "people", "per", "plus",
  "position", "preferred", "problem", "problems", "process", "processes",
  "product", "products", "production", "professional", "proficiency",
  "proficient", "project", "projects", "proven", "provide", "qualifications",
  "qualified", "quality", "related", "relevant", "remote", "report",
  "required", "requirements", "responsibilities", "responsibility",
  "responsible", "results", "role", "salary", "scale", "science", "seeking",
  "self-starter", "senior", "services", "set", "shipping", "should", "skill",
  "skills", "small", "software", "solid", "solutions", "solve", "solving",
  "some", "staff", "stakeholders", "startup", "status", "strong", "success",
  "successful", "such", "support", "supporting", "systems", "take", "team",
  "teams", "technical", "technology", "than", "that", "the", "their", "them",
  "then", "there", "these", "they", "this", "through", "time", "title", "to",
  "together", "tools", "track", "understanding", "up", "us", "use", "used",
  "user", "users", "using", "value", "values", "various", "very", "vision",
  "want", "way", "we", "well", "what", "when", "where", "which", "while",
  "who", "will", "with", "within", "without", "work", "working", "world",
  "write", "writing", "written", "year", "years", "you", "your",
]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildTermRegex(term: string): RegExp {
  const normalizedWhitespace = term
    .trim()
    .split(/\s+/)
    .map(escapeRegExp)
    .join("[\\s\\-/]+");

  const lower = term.trim().toLowerCase();
  // Bare "c" must not match "C++" or "C#", and bare "go" is matched case-sensitively when capitalized or via "golang".
  const extraRightExclusions = lower === "c" ? "+#" : "";
  const rightBoundary = `(?=$|[^A-Za-z0-9_${extraRightExclusions}])`;

  if (lower === "go") {
    return new RegExp(`(?:^|[^A-Za-z0-9_])(Go)(?=$|[^A-Za-z0-9_])`, "g");
  }

  return new RegExp(
    `(?:^|[^A-Za-z0-9_])(${normalizedWhitespace})${rightBoundary}`,
    "gi",
  );
}

export function countTermOccurrences(text: string, term: string): number {
  if (!text || !term.trim()) return 0;
  const regex = buildTermRegex(term);
  let count = 0;
  for (const _ of text.matchAll(regex)) {
    count += 1;
  }
  return count;
}

const PREFERRED_HEADING_RE =
  /^\s*(?:#+\s*)?(?:nice[\s-]to[\s-]have|preferred(?:\s+qualifications|\s+skills)?|bonus(?:\s+points)?|plus(?:es)?|desirable)\b/i;

const REQUIRED_HEADING_RE =
  /^\s*(?:#+\s*)?(?:requirements|required(?:\s+qualifications|\s+skills)?|qualifications|minimum\s+qualifications|must[\s-]have|what\s+you(?:'ll)?\s+need|what\s+you\s+bring|essential)\b/i;

const GENERAL_HEADING_RE =
  /^\s*(?:#+\s*)?(?:responsibilities|what\s+you(?:'ll)?\s+do|about\s+(?:the\s+role|us)|overview|benefits|perks)\b/i;

const INLINE_PREFERRED_RE =
  /\b(?:nice[\s-]to[\s-]have|preferred|bonus|a\s+plus|ideally|desirable|optional)\b/i;

const INLINE_REQUIRED_RE =
  /\b(?:must[\s-]have|required|essential|mandatory|minimum\s+of)\b/i;

function classifyLineImportance(
  line: string,
  sectionImportance: KeywordImportance,
): KeywordImportance {
  if (INLINE_PREFERRED_RE.test(line)) return "preferred";
  if (INLINE_REQUIRED_RE.test(line)) return "required";
  return sectionImportance;
}

function mergeImportance(
  current: KeywordImportance | undefined,
  next: KeywordImportance,
): KeywordImportance {
  if (!current) return next;
  if (current === "required" || next === "required") return "required";
  if (current === "general" || next === "general") return "general";
  return "preferred";
}

function importanceWeight(importance: KeywordImportance): number {
  switch (importance) {
    case "required":
      return 3;
    case "general":
      return 2;
    case "preferred":
      return 1.5;
  }
}

function extractMinimumYears(text: string): number | null {
  const regex = /(\d{1,2})\s*\+?\s*(?:-\s*\d{1,2}\s*)?years?\s+(?:of\s+)?(?:relevant\s+|professional\s+|industry\s+)?experience/gi;
  let minYears: number | null = null;
  for (const match of text.matchAll(regex)) {
    const num = Number(match[1]);
    if (Number.isFinite(num) && num > 0 && num <= 25) {
      minYears = minYears === null ? num : Math.min(minYears, num);
    }
  }
  return minYears;
}

export interface ExtractKeywordsOptions {
  maxKeywords?: number;
}

export function analyzeJobDescription(
  jobDescription: string,
  options?: ExtractKeywordsOptions,
): JobDescriptionAnalysis {
  const maxKeywords = options?.maxKeywords ?? 35;
  const lines = jobDescription.split(/\r?\n/);

  interface LineSegment {
    text: string;
    importance: KeywordImportance;
  }

  const classifiedLines: LineSegment[] = [];
  let currentSection: KeywordImportance = "general";

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (trimmed.length <= 70 && PREFERRED_HEADING_RE.test(trimmed)) {
      currentSection = "preferred";
      continue;
    }
    if (trimmed.length <= 70 && REQUIRED_HEADING_RE.test(trimmed)) {
      currentSection = "required";
      continue;
    }
    if (trimmed.length <= 70 && GENERAL_HEADING_RE.test(trimmed)) {
      currentSection = "general";
      continue;
    }

    classifiedLines.push({
      text: trimmed,
      importance: classifyLineImportance(trimmed, currentSection),
    });
  }

  const found = new Map<
    string,
    {
      term: string;
      aliases: readonly string[];
      category: KeywordCategory;
      importance: KeywordImportance;
      frequency: number;
    }
  >();

  // 1. Curated lexicon scan (deterministic, handles punctuation & aliases)
  for (const entry of CURATED_LEXICON) {
    const allForms = [entry.canonical, ...(entry.aliases ?? [])];
    const normalized = entry.canonical.toLowerCase();
    let totalFreq = 0;
    let importance: KeywordImportance | undefined;

    for (const seg of classifiedLines) {
      let lineHits = 0;
      for (const form of allForms) {
        lineHits += countTermOccurrences(seg.text, form);
      }
      if (lineHits > 0) {
        totalFreq += lineHits;
        importance = mergeImportance(importance, seg.importance);
      }
    }

    if (totalFreq > 0 && importance) {
      found.set(normalized, {
        term: entry.canonical,
        aliases: allForms.map((f) => f.toLowerCase()),
        category: entry.category,
        importance,
        frequency: totalFreq,
      });
    }
  }

  // 2. Technical identifier heuristic (camelCase, PascalCase, acronyms like SAML, RBAC, WebGL)
  const knownAliases = new Set<string>();
  for (const entry of CURATED_LEXICON) {
    knownAliases.add(entry.canonical.toLowerCase());
    for (const alias of entry.aliases ?? []) {
      knownAliases.add(alias.toLowerCase());
    }
  }

  const techTokenRegex =
    /\b(?:[A-Z]{2,6}\d*|[A-Z][a-z]+[A-Z][A-Za-z0-9]*|[a-z]+[A-Z][A-Za-z0-9]*)\b/g;

  for (const seg of classifiedLines) {
    for (const match of seg.text.matchAll(techTokenRegex)) {
      const raw = match[0];
      if (!raw) continue;
      const lower = raw.toLowerCase();
      if (STOPWORDS.has(lower) || knownAliases.has(lower) || lower.length < 2) {
        continue;
      }

      const existing = found.get(lower);
      if (existing) {
        existing.frequency += 1;
        existing.importance = mergeImportance(
          existing.importance,
          seg.importance,
        );
      } else {
        found.set(lower, {
          term: raw,
          aliases: [lower],
          category: "tool",
          importance: seg.importance,
          frequency: 1,
        });
      }
    }
  }

  const keywords: ExtractedKeyword[] = Array.from(found.entries())
    .map(([normalized, item]) => {
      const weight = importanceWeight(item.importance);
      return {
        term: item.term,
        normalized,
        aliases: item.aliases,
        category: item.category,
        importance: item.importance,
        frequency: item.frequency,
        weight,
      };
    })
    .sort((a, b) => {
      const scoreA = a.weight * Math.min(a.frequency, 3);
      const scoreB = b.weight * Math.min(b.frequency, 3);
      if (scoreB !== scoreA) return scoreB - scoreA;
      if (b.frequency !== a.frequency) return b.frequency - a.frequency;
      return a.normalized.localeCompare(b.normalized);
    })
    .slice(0, maxKeywords);

  return {
    keywords,
    requiredKeywords: keywords
      .filter((k) => k.importance === "required")
      .map((k) => k.term),
    preferredKeywords: keywords
      .filter((k) => k.importance === "preferred")
      .map((k) => k.term),
    minimumYearsExperience: extractMinimumYears(jobDescription),
  };
}

export function extractKeywords(
  jobDescription: string,
  options?: ExtractKeywordsOptions,
): ExtractedKeyword[] {
  return analyzeJobDescription(jobDescription, options).keywords;
}

function collectSectionText(section: CvSection): string {
  const parts: string[] = [];
  switch (section.type) {
    case "summary":
      for (const entry of section.entries) {
        if (!entry.hidden) parts.push(stripInlineFormatting(entry.content));
      }
      break;
    case "experience":
      for (const entry of section.entries) {
        if (entry.hidden) continue;
        parts.push(
          entry.role,
          entry.company,
          entry.summary ? stripInlineFormatting(entry.summary) : "",
          ...entry.bullets.map(stripInlineFormatting),
        );
      }
      break;
    case "education":
      for (const entry of section.entries) {
        if (entry.hidden) continue;
        parts.push(
          entry.degree,
          entry.field ?? "",
          entry.institution,
          ...entry.bullets.map(stripInlineFormatting),
        );
      }
      break;
    case "skills":
      for (const entry of section.entries) {
        if (!entry.hidden) parts.push(entry.category, ...entry.skills);
      }
      break;
    case "projects":
      for (const entry of section.entries) {
        if (entry.hidden) continue;
        parts.push(
          entry.name,
          entry.role ?? "",
          ...(entry.technologies ?? []),
          entry.summary ? stripInlineFormatting(entry.summary) : "",
          ...entry.bullets.map(stripInlineFormatting),
        );
      }
      break;
    case "certifications":
      for (const entry of section.entries) {
        if (!entry.hidden) parts.push(entry.name, entry.issuer);
      }
      break;
    case "publications":
      for (const entry of section.entries) {
        if (entry.hidden) continue;
        parts.push(
          entry.title,
          entry.publisher,
          entry.summary ? stripInlineFormatting(entry.summary) : "",
        );
      }
      break;
    case "languages":
      for (const entry of section.entries) {
        if (!entry.hidden) {
          parts.push(entry.language, entry.certification ?? "");
        }
      }
      break;
    case "awards":
      for (const entry of section.entries) {
        if (entry.hidden) continue;
        parts.push(
          entry.title,
          entry.issuer,
          entry.summary ? stripInlineFormatting(entry.summary) : "",
        );
      }
      break;
    case "volunteering":
      for (const entry of section.entries) {
        if (entry.hidden) continue;
        parts.push(
          entry.role,
          entry.organization,
          ...entry.bullets.map(stripInlineFormatting),
        );
      }
      break;
    case "custom":
      for (const entry of section.entries) {
        if (entry.hidden) continue;
        parts.push(
          entry.title,
          entry.subtitle ?? "",
          ...entry.bullets.map(stripInlineFormatting),
        );
      }
      break;
  }
  return parts.filter(Boolean).join(" ");
}

export function matchKeywordsAgainstCv(
  doc: CvDocument,
  keywords: readonly ExtractedKeyword[],
): CvKeywordMatchResult {
  if (keywords.length === 0) {
    return {
      matched: [],
      missingRequired: [],
      missingPreferred: [],
      missingGeneral: [],
      coverageScore: 100,
    };
  }

  const sectionTexts: Array<{ name: string; text: string }> = [
    {
      name: "basics",
      text: [doc.basics.headline ?? "", doc.basics.location ?? ""].join(" "),
    },
    ...doc.sections
      .filter((s) => s.visible !== false)
      .map((section) => ({
        name: section.type,
        text: collectSectionText(section),
      })),
  ];

  const matched: KeywordMatchDetail[] = [];
  const missingRequired: ExtractedKeyword[] = [];
  const missingPreferred: ExtractedKeyword[] = [];
  const missingGeneral: ExtractedKeyword[] = [];

  let matchedWeight = 0;
  let totalWeight = 0;

  for (const kw of keywords) {
    totalWeight += kw.weight;
    const hitSections: string[] = [];
    const forms = kw.aliases.length > 0 ? kw.aliases : [kw.term];

    for (const sec of sectionTexts) {
      const hit = forms.some((form) => countTermOccurrences(sec.text, form) > 0);
      if (hit && !hitSections.includes(sec.name)) {
        hitSections.push(sec.name);
      }
    }

    if (hitSections.length > 0) {
      matchedWeight += kw.weight;
      matched.push({ keyword: kw, sections: hitSections });
    } else if (kw.importance === "required") {
      missingRequired.push(kw);
    } else if (kw.importance === "preferred") {
      missingPreferred.push(kw);
    } else {
      missingGeneral.push(kw);
    }
  }

  const coverageScore =
    totalWeight > 0 ? Math.round((matchedWeight / totalWeight) * 100) : 100;

  return {
    matched,
    missingRequired,
    missingPreferred,
    missingGeneral,
    coverageScore,
  };
}
