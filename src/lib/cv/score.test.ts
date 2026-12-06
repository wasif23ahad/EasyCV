import { describe, expect, it } from "vitest";
import { createEmptyCvDocument, type CvDocument } from "./schema";
import { scoreCv } from "./score";

function buildStrongCv(): CvDocument {
  return {
    schemaVersion: 1,
    basics: {
      fullName: "Marcus Vance",
      headline: "Senior TypeScript & Platform Engineer",
      email: "marcus@example.com",
      phone: "+1-555-0144",
      location: "New York, NY",
      links: [{ label: "GitHub", url: "https://github.com/mvance" }],
    },
    sections: [
      {
        id: "s-sum",
        type: "summary",
        title: "Professional Summary",
        entries: [
          {
            id: "sum-1",
            content:
              "Senior software engineer specializing in TypeScript, Next.js, PostgreSQL, and resilient cloud APIs.",
          },
        ],
      },
      {
        id: "s-exp",
        type: "experience",
        title: "Experience",
        entries: [
          {
            id: "exp-1",
            company: "LedgerFlow",
            role: "Senior Software Engineer",
            startDate: "2021-06",
            isCurrent: true,
            bullets: [
              "Architected TypeScript and PostgreSQL settlement services handling 25,000 requests per minute with 99.98% uptime.",
              "Migrated legacy frontend to Next.js and Docker, reducing bundle size by 34% and build duration by 12 minutes.",
              "Implemented Playwright end-to-end test suites covering 40 critical checkout and billing workflows.",
              "Designed REST API rate limiting and OAuth token rotation across 6 production microservices.",
            ],
          },
        ],
      },
      {
        id: "s-edu",
        type: "education",
        title: "Education",
        entries: [
          {
            id: "edu-1",
            institution: "Cornell University",
            degree: "B.S. Computer Science",
            startDate: "2015-08",
            endDate: "2019-05",
            bullets: [],
          },
        ],
      },
      {
        id: "s-sk",
        type: "skills",
        title: "Skills",
        entries: [
          {
            id: "sk-1",
            category: "Core Stack",
            skills: [
              "TypeScript",
              "Next.js",
              "React",
              "PostgreSQL",
              "Docker",
              "Playwright",
              "REST API",
              "OAuth",
            ],
          },
        ],
      },
    ],
  };
}

describe("scoreCv deterministic scoring", () => {
  it("scores a complete, quantified, keyword-matched CV highly on a strict-ATS template", () => {
    const cv = buildStrongCv();
    const jd = `
      Requirements:
      - TypeScript, Next.js, PostgreSQL, Docker, REST API
      Preferred:
      - Playwright, OAuth, Kubernetes
    `;

    const result = scoreCv(cv, {
      jobDescription: jd,
      templateId: "classic-clean",
    });

    expect(result.overall).toBeGreaterThanOrEqual(80);
    expect(result.rubricDeterministic.keywordMatch).toBeGreaterThanOrEqual(80);
    expect(result.rubricDeterministic.atsCompliance).toBe(100);
    expect(result.breakdown.completeness.score).toBe(100);
    expect(result.breakdown.keywordCoverage.missingPreferred).toContain(
      "Kubernetes",
    );
  });

  it("reduces ATS score and marks modern-only when a sidebar template is selected", () => {
    const cv = buildStrongCv();
    const strictScore = scoreCv(cv, { templateId: "classic-clean" });
    const sidebarScore = scoreCv(cv, { templateId: "harbor-rail" });

    expect(sidebarScore.breakdown.ats.atsCompatibility).toBe("modern-only");
    expect(sidebarScore.breakdown.ats.score).toBeLessThan(
      strictScore.breakdown.ats.score,
    );
  });

  it("scores an empty CV low without throwing and leaves keywordMatch null when no JD is given", () => {
    const empty = createEmptyCvDocument();
    const res = scoreCv(empty);
    expect(res.rubricDeterministic.keywordMatch).toBeNull();
    expect(res.overall).toBeLessThan(35);
    expect(res.breakdown.completeness.score).toBe(0);
  });
});
