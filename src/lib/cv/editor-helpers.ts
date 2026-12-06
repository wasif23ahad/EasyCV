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
