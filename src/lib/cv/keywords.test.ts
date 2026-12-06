import { describe, expect, it } from "vitest";
import {
  analyzeJobDescription,
  countTermOccurrences,
  matchKeywordsAgainstCv,
} from "./keywords";
import type { CvDocument } from "./schema";

describe("keyword extraction and CV matching", () => {
  it("handles punctuation-bearing skills without confusing C with C++ or C#", () => {
    const text = "Experience with C++, C#, .NET, Next.js, Node.js, and CI/CD.";
    expect(countTermOccurrences(text, "C++")).toBe(1);
    expect(countTermOccurrences(text, "C#")).toBe(1);
    expect(countTermOccurrences(text, "C")).toBe(0);
    expect(countTermOccurrences(text, ".NET")).toBe(1);
    expect(countTermOccurrences(text, "Next.js")).toBe(1);
    expect(countTermOccurrences(text, "CI/CD")).toBe(1);
  });

  it("classifies required vs preferred keywords and extracts minimum years of experience", () => {
    const jd = `
      Senior Full-Stack Engineer
      We are hiring an engineer with 5+ years of experience building cloud web apps.

      Requirements:
      - Strong proficiency in TypeScript, React, Next.js, and PostgreSQL
      - Production experience with Docker and REST API design

      Nice to have:
      - Experience with Kubernetes (k8s) and OpenTelemetry
      - GraphQL is a plus
    `;

    const analysis = analyzeJobDescription(jd);
    expect(analysis.minimumYearsExperience).toBe(5);
    expect(analysis.requiredKeywords).toEqual(
      expect.arrayContaining(["TypeScript", "React", "Next.js", "PostgreSQL", "Docker"]),
    );
    expect(analysis.preferredKeywords).toEqual(
      expect.arrayContaining(["Kubernetes", "OpenTelemetry", "GraphQL"]),
    );
  });

  it("matches aliases (such as Postgres -> PostgreSQL) against CV sections", () => {
    const jd = `
      Requirements:
      - TypeScript, PostgreSQL, Docker
      Preferred:
      - Kubernetes
    `;
    const analysis = analyzeJobDescription(jd);

    const cv: CvDocument = {
      schemaVersion: 1,
      basics: {
        fullName: "Samir Patel",
        email: "samir@example.com",
        links: [],
      },
      sections: [
        {
          id: "s-exp",
          type: "experience",
          title: "Experience",
          entries: [
            {
              id: "e-1",
              company: "Acme",
              role: "Engineer",
              startDate: "2022-01",
              bullets: [
                "Built **TypeScript** services backed by Postgres in Docker containers.",
              ],
            },
          ],
        },
      ],
    };

    const match = matchKeywordsAgainstCv(cv, analysis.keywords);
    const matchedNames = match.matched.map((m) => m.keyword.term);
    expect(matchedNames).toEqual(
      expect.arrayContaining(["TypeScript", "PostgreSQL", "Docker"]),
    );
    expect(match.missingRequired).toHaveLength(0);
    expect(match.missingPreferred.map((k) => k.term)).toContain("Kubernetes");
    expect(match.coverageScore).toBeGreaterThan(75);
  });
});
