import {
  CV_SCHEMA_VERSION,
  type CvDocument,
  type CvEntry,
  type CvSection,
  type CvSectionType,
} from "./schema";

export const SECTION_LABELS: Record<CvSectionType, string> = {
  summary: "Summary",
  experience: "Experience",
  education: "Education",
  skills: "Skills",
  projects: "Projects",
  certifications: "Certifications",
  publications: "Publications",
  languages: "Languages",
  awards: "Awards",
  volunteering: "Volunteering",
  custom: "Custom Section",
};

export function createClientEntityId(prefix: string): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return `${prefix}-${globalThis.crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultEntry(
  type: CvSectionType,
  id: string = createClientEntityId(type.slice(0, 3)),
): CvEntry {
  switch (type) {
    case "summary":
      return { id, content: "" };
    case "experience":
      return {
        id,
        company: "",
        role: "",
        location: "",
        startDate: "",
        endDate: "",
        isCurrent: false,
        bullets: [""],
      };
    case "education":
      return {
        id,
        institution: "",
        degree: "",
        field: "",
        startDate: "",
        endDate: "",
        bullets: [],
      };
    case "skills":
      return {
        id,
        category: "",
        skills: ["TypeScript"],
      };
    case "projects":
      return {
        id,
        name: "",
        role: "",
        summary: "",
        bullets: [""],
      };
    case "certifications":
      return {
        id,
        name: "",
        issuer: "",
        issueDate: "",
      };
    case "publications":
      return {
        id,
        title: "",
        publisher: "",
        date: "",
      };
    case "languages":
      return {
        id,
        language: "",
        proficiency: "professional",
      };
    case "awards":
      return {
        id,
        title: "",
        issuer: "",
        date: "",
      };
    case "volunteering":
      return {
        id,
        organization: "",
        role: "",
        startDate: "",
        endDate: "",
        bullets: [""],
      };
    case "custom":
      return {
        id,
        title: "",
        subtitle: "",
        date: "",
        bullets: [""],
      };
  }
}

export function createDefaultSection(
  type: CvSectionType,
  id: string = createClientEntityId(`sec-${type.slice(0, 3)}`),
): CvSection {
  const title = SECTION_LABELS[type];
  switch (type) {
    case "summary":
      return {
        id,
        type: "summary",
        title,
        visible: true,
        entries: [{ id: createClientEntityId("sum"), content: "" }],
      };
    case "experience":
      return {
        id,
        type: "experience",
        title,
        visible: true,
        entries: [
          {
            id: createClientEntityId("exp"),
            company: "",
            role: "",
            startDate: "",
            bullets: [""],
          },
        ],
      };
    case "education":
      return {
        id,
        type: "education",
        title,
        visible: true,
        entries: [
          {
            id: createClientEntityId("edu"),
            institution: "",
            degree: "",
            bullets: [],
          },
        ],
      };
    case "skills":
      return {
        id,
        type: "skills",
        title,
        visible: true,
        entries: [
          {
            id: createClientEntityId("sk"),
            category: "Core",
            skills: ["TypeScript"],
          },
        ],
      };
    case "projects":
      return {
        id,
        type: "projects",
        title,
        visible: true,
        entries: [
          {
            id: createClientEntityId("prj"),
            name: "",
            bullets: [""],
          },
        ],
      };
    case "certifications":
      return {
        id,
        type: "certifications",
        title,
        visible: true,
        entries: [
          {
            id: createClientEntityId("crt"),
            name: "",
            issuer: "",
          },
        ],
      };
    case "publications":
      return {
        id,
        type: "publications",
        title,
        visible: true,
        entries: [
          {
            id: createClientEntityId("pub"),
            title: "",
            publisher: "",
          },
        ],
      };
    case "languages":
      return {
        id,
        type: "languages",
        title,
        visible: true,
        entries: [
          {
            id: createClientEntityId("lng"),
            language: "",
            proficiency: "professional",
          },
        ],
      };
    case "awards":
      return {
        id,
        type: "awards",
        title,
        visible: true,
        entries: [
          {
            id: createClientEntityId("awd"),
            title: "",
            issuer: "",
          },
        ],
      };
    case "volunteering":
      return {
        id,
        type: "volunteering",
        title,
        visible: true,
        entries: [
          {
            id: createClientEntityId("vol"),
            organization: "",
            role: "",
            bullets: [""],
          },
        ],
      };
    case "custom":
      return {
        id,
        type: "custom",
        title,
        visible: true,
        entries: [
          {
            id: createClientEntityId("cst"),
            title: "",
            bullets: [""],
          },
        ],
      };
  }
}

export function createStarterCvDocument(): CvDocument {
  return {
    schemaVersion: CV_SCHEMA_VERSION,
    basics: {
      fullName: "Alex Rivera",
      headline: "Senior Software Engineer",
      email: "alex.rivera@example.com",
      phone: "+1 415 555 0134",
      location: "San Francisco, CA",
      links: [{ label: "GitHub", url: "https://github.com/alexrivera" }],
    },
    sections: [
      {
        id: "sec-summary",
        type: "summary",
        title: "Summary",
        visible: true,
        entries: [
          {
            id: "sum-1",
            content:
              "Product-focused software engineer with **7 years** building reliable web platforms and developer tools.",
          },
        ],
      },
      {
        id: "sec-experience",
        type: "experience",
        title: "Experience",
        visible: true,
        entries: [
          {
            id: "exp-1",
            company: "Northwind Systems",
            role: "Senior Software Engineer",
            location: "San Francisco, CA",
            startDate: "2022-03",
            isCurrent: true,
            bullets: [
              "Reduced p95 checkout API latency by **38%** across 12 services using TypeScript and PostgreSQL.",
              "Led migration to zero-downtime containerized releases for a 25-engineer organization.",
            ],
          },
          {
            id: "exp-2",
            company: "Harbor Apps",
            role: "Software Engineer",
            location: "Seattle, WA",
            startDate: "2019-06",
            endDate: "2022-02",
            bullets: [
              "Built interactive analytics dashboards serving 45,000 monthly active users.",
              "Standardized automated integration testing, cutting production regressions by 42%.",
            ],
          },
        ],
      },
      {
        id: "sec-education",
        type: "education",
        title: "Education",
        visible: true,
        entries: [
          {
            id: "edu-1",
            institution: "University of Washington",
            degree: "B.S.",
            field: "Computer Science",
            startDate: "2015-09",
            endDate: "2019-06",
            bullets: [],
          },
        ],
      },
      {
        id: "sec-skills",
        type: "skills",
        title: "Skills",
        visible: true,
        entries: [
          {
            id: "sk-1",
            category: "Languages & Frameworks",
            skills: ["TypeScript", "React", "Next.js", "Node.js", "SQL"],
          },
          {
            id: "sk-2",
            category: "Infrastructure",
            skills: ["PostgreSQL", "Docker", "Kubernetes", "Playwright"],
          },
        ],
      },
    ],
  };
}

export function createCustomTitledSection(
  type: CvSectionType,
  customTitle?: string,
  id: string = createClientEntityId(`sec-${type.slice(0, 3)}`),
): CvSection {
  const base = createDefaultSection(type, id);
  const trimmed = customTitle?.trim();
  return trimmed ? { ...base, title: trimmed } : base;
}

export interface EntryDisplaySummary {
  title: string;
  subtitle?: string;
  meta?: string;
}

export function getEntryDisplaySummary(
  sectionType: CvSectionType,
  entry: CvEntry,
): EntryDisplaySummary {
  switch (sectionType) {
    case "summary": {
      const e = entry as Extract<CvSection, { type: "summary" }>["entries"][number];
      const text = e.content.replace(/\*\*|\*/g, "").trim();
      return {
        title: text ? text.slice(0, 80) + (text.length > 80 ? "…" : "") : "Untitled summary",
      };
    }
    case "experience": {
      const e = entry as Extract<CvSection, { type: "experience" }>["entries"][number];
      const dates = [e.startDate, e.isCurrent ? "Present" : e.endDate]
        .filter(Boolean)
        .join(" – ");
      return {
        title: e.role || e.company || "Untitled role",
        subtitle: e.role && e.company ? e.company : undefined,
        meta: [dates, e.location].filter(Boolean).join(" · ") || undefined,
      };
    }
    case "education": {
      const e = entry as Extract<CvSection, { type: "education" }>["entries"][number];
      const deg = [e.degree, e.field].filter(Boolean).join(", ");
      const dates = [e.startDate, e.endDate].filter(Boolean).join(" – ");
      return {
        title: deg || e.institution || "Untitled education",
        subtitle: deg && e.institution ? e.institution : undefined,
        meta: [dates, e.gpa].filter(Boolean).join(" · ") || undefined,
      };
    }
    case "skills": {
      const e = entry as Extract<CvSection, { type: "skills" }>["entries"][number];
      const list = e.skills.filter(Boolean).join(", ");
      return {
        title: e.category || "Skill group",
        subtitle: list ? list.slice(0, 90) + (list.length > 90 ? "…" : "") : undefined,
        meta: e.proficiency || undefined,
      };
    }
    case "projects": {
      const e = entry as Extract<CvSection, { type: "projects" }>["entries"][number];
      const tech = e.technologies?.filter(Boolean).join(", ");
      const dates = [e.startDate, e.endDate].filter(Boolean).join(" – ");
      return {
        title: e.name || "Untitled project",
        subtitle: tech || e.role || undefined,
        meta: dates || undefined,
      };
    }
    case "certifications": {
      const e = entry as Extract<CvSection, { type: "certifications" }>["entries"][number];
      return {
        title: e.name || "Untitled certification",
        subtitle: e.issuer || undefined,
        meta: e.issueDate || undefined,
      };
    }
    case "publications": {
      const e = entry as Extract<CvSection, { type: "publications" }>["entries"][number];
      return {
        title: e.title || "Untitled publication",
        subtitle: e.publisher || undefined,
        meta: e.date || undefined,
      };
    }
    case "languages": {
      const e = entry as Extract<CvSection, { type: "languages" }>["entries"][number];
      return {
        title: e.language || "Language",
        subtitle: e.proficiency,
        meta: e.certification || undefined,
      };
    }
    case "awards": {
      const e = entry as Extract<CvSection, { type: "awards" }>["entries"][number];
      return {
        title: e.title || "Untitled award",
        subtitle: e.issuer || undefined,
        meta: e.date || undefined,
      };
    }
    case "volunteering": {
      const e = entry as Extract<CvSection, { type: "volunteering" }>["entries"][number];
      const dates = [e.startDate, e.isCurrent ? "Present" : e.endDate]
        .filter(Boolean)
        .join(" – ");
      return {
        title: e.role || e.organization || "Volunteering",
        subtitle: e.role && e.organization ? e.organization : undefined,
        meta: dates || undefined,
      };
    }
    case "custom": {
      const e = entry as Extract<CvSection, { type: "custom" }>["entries"][number];
      return {
        title: e.title || "Untitled item",
        subtitle: e.subtitle || undefined,
        meta: [e.date, e.location].filter(Boolean).join(" · ") || undefined,
      };
    }
  }
}

export function canSortSectionByDate(type: CvSectionType): boolean {
  return (
    type === "experience" ||
    type === "education" ||
    type === "projects" ||
    type === "certifications" ||
    type === "publications" ||
    type === "awards" ||
    type === "volunteering"
  );
}

function extractSortableDateScore(raw?: string, isCurrent?: boolean): number {
  if (isCurrent) return 999999;
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (/present|current|now/i.test(trimmed)) return 999999;
  const ym = /^(\d{4})-(\d{2})/.exec(trimmed);
  if (ym) {
    return Number(ym[1]) * 100 + Number(ym[2]);
  }
  const yearMatch = /\b((?:19|20)\d{2})\b/.exec(trimmed);
  if (yearMatch) {
    const months = [
      "jan", "feb", "mar", "apr", "may", "jun",
      "jul", "aug", "sep", "oct", "nov", "dec",
    ];
    const lower = trimmed.toLowerCase();
    const monthIdx = months.findIndex((m) => lower.includes(m));
    return Number(yearMatch[1]) * 100 + (monthIdx >= 0 ? monthIdx + 1 : 0);
  }
  return 0;
}

export function sortSectionEntriesByDate(section: CvSection): CvSection {
  if (!canSortSectionByDate(section.type) || section.entries.length <= 1) {
    return section;
  }

  const scored = section.entries.map((entry, idx) => {
    let score = 0;
    const rec = entry as Record<string, unknown>;
    const isCurrent = rec.isCurrent === true;
    const endDate = typeof rec.endDate === "string" ? rec.endDate : undefined;
    const startDate =
      typeof rec.startDate === "string"
        ? rec.startDate
        : typeof rec.issueDate === "string"
          ? rec.issueDate
          : typeof rec.date === "string"
            ? rec.date
            : undefined;
    score = Math.max(
      extractSortableDateScore(endDate, isCurrent),
      extractSortableDateScore(startDate, false),
    );
    return { entry, score, idx };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return {
    ...section,
    entries: scored.map((item) => item.entry),
  } as CvSection;
}

export function duplicateCvEntry<T extends CvEntry>(
  sectionType: CvSectionType,
  entry: T,
): T {
  const copy = structuredClone(entry);
  copy.id = createClientEntityId(sectionType.slice(0, 3));
  delete copy.sourceEntryId;
  return copy;
}

export function reorderItems<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  if (moved !== undefined) {
    next.splice(toIndex, 0, moved);
  }
  return next;
}

export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

export function createHistoryState<T>(initial: T): HistoryState<T> {
  return { past: [], present: initial, future: [] };
}

export function pushHistory<T>(
  state: HistoryState<T>,
  nextPresent: T,
  maxDepth = 50,
): HistoryState<T> {
  const past = [...state.past, state.present];
  const trimmedPast =
    past.length > maxDepth ? past.slice(past.length - maxDepth) : past;
  return {
    past: trimmedPast,
    present: nextPresent,
    future: [],
  };
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1]!;
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) return state;
  const next = state.future[0]!;
  return {
    past: [...state.past, state.present],
    present: next,
    future: state.future.slice(1),
  };
}
