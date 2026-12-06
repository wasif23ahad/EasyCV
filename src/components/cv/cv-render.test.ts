import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CvDocument } from "@/lib/cv/schema";
import { getTemplateOrDefault } from "@/lib/cv/templates";
import { CvDocumentRenderer } from "./cv-document-renderer";
import { paginateBlocksByHeight } from "./cv-paginated-preview";
import { getPageDimensions, partitionSectionsForPreset } from "./cv-theme";

const richSampleDoc: CvDocument = {
  schemaVersion: 1,
  basics: {
    fullName: "Nadia Rahman <script>alert(1)</script>",
    headline: "Distributed Systems Architect",
    email: "nadia.rahman@example.com",
    phone: "+1 415 555 0192",
    location: "San Francisco, CA",
    links: [{ label: "Portfolio", url: "https://nadiarahman.dev" }],
  },
  sections: [
    {
      id: "sec-summary",
      type: "summary",
      title: "Executive Summary",
      entries: [
        {
          id: "sum-1",
          content:
            "Systems architect with **11 years** scaling multi-region storage engines.",
        },
      ],
    },
    {
      id: "sec-exp",
      type: "experience",
      title: "Experience",
      entries: [
        {
          id: "exp-1",
          company: "Helios Data",
          role: "Principal Engineer",
          location: "San Francisco",
          startDate: "2022-04",
          isCurrent: true,
          bullets: [
            "Reduced tail read latency by **38%** across 6 regions.",
            "Prevented `<img onerror=alert(1)>` injection in audit viewers.",
          ],
        },
      ],
    },
    {
      id: "sec-skills",
      type: "skills",
      title: "Core Skills",
      entries: [
        {
          id: "sk-1",
          category: "Systems",
          skills: ["Rust", "Go", "PostgreSQL", "Raft"],
        },
      ],
    },
    {
      id: "sec-edu",
      type: "education",
      title: "Education",
      entries: [
        {
          id: "edu-1",
          institution: "UC Berkeley",
          degree: "B.S.",
          field: "Computer Science",
          startDate: "2011-09",
          endDate: "2015-05",
          bullets: [],
        },
      ],
    },
  ],
};

describe("CV rendering components, theme geometry, and pagination", () => {
  it("computes accurate A4 and US Letter dimensions", () => {
    const a4 = getPageDimensions("A4");
    const letter = getPageDimensions("Letter");

    expect(a4.widthMm).toBe(210);
    expect(a4.heightMm).toBe(297);
    expect(letter.widthMm).toBe(215.9);
    expect(letter.heightMm).toBe(279.4);
    expect(a4.heightPx).toBeGreaterThan(letter.heightPx);
  });

  it("partitions main and secondary sections cleanly for two-column and sidebar templates", () => {
    const classic = partitionSectionsForPreset(
      richSampleDoc,
      getTemplateOrDefault("classic-clean"),
    );
    expect(classic.mainSections).toHaveLength(4);
    expect(classic.secondarySections).toHaveLength(0);

    const harbor = partitionSectionsForPreset(
      richSampleDoc,
      getTemplateOrDefault("harbor-rail"),
    );
    expect(harbor.mainSections.map((s) => s.type)).toEqual([
      "summary",
      "experience",
    ]);
    expect(harbor.secondarySections.map((s) => s.type)).toEqual([
      "skills",
      "education",
    ]);
  });

  it("renders all 4 layout primitives cleanly while escaping HTML and preserving DOM reading order", () => {
    const templatesToCheck = [
      { id: "classic-clean", layout: "classic" },
      { id: "keystone-grid", layout: "header-two-column" },
      { id: "harbor-rail", layout: "sidebar-left" },
      { id: "beacon-aside", layout: "sidebar-right" },
    ] as const;

    for (const item of templatesToCheck) {
      const html = renderToStaticMarkup(
        createElement(CvDocumentRenderer, {
          document: richSampleDoc,
          templateId: item.id,
          mode: "print",
        }),
      );

      expect(html).toContain(`data-cv-template="${item.id}"`);
      expect(html).toContain(`data-cv-layout="${item.layout}"`);
      expect(html).not.toContain("<script>");
      expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
      expect(html).not.toContain("<img onerror");
      expect(html).toContain('<strong class="font-semibold">38%</strong>');

      // Even in sidebar-left ("harbor-rail"), candidate basics and experience precede sidebar skills in DOM order
      const idxName = html.indexOf("Nadia Rahman");
      const idxCompany = html.indexOf("Helios Data");
      const idxSkill = html.indexOf("PostgreSQL");
      expect(idxName).toBeGreaterThan(-1);
      expect(idxCompany).toBeGreaterThan(idxName);
      expect(idxSkill).toBeGreaterThan(idxCompany);
    }

    // Verify classic-academic renders centered serif layout, formatted dates,
    // and inline project tech stacks without doubling GPA prefixes
    const academicHtml = renderToStaticMarkup(
      createElement(CvDocumentRenderer, {
        document: {
          ...richSampleDoc,
          sections: [
            ...richSampleDoc.sections,
            {
              id: "sec-proj",
              type: "projects",
              title: "Projects",
              entries: [
                {
                  id: "p1",
                  name: "Vector Engine",
                  url: "https://github.com/example/vector",
                  technologies: ["Rust", "FAISS"],
                  bullets: ["Indexed 10M embeddings."],
                },
              ],
            },
          ],
        },
        templateId: "classic-academic",
        mode: "print",
      }),
    );
    expect(academicHtml).toContain('data-cv-template="classic-academic"');
    expect(academicHtml).toContain("Apr 2022 – Present");
    expect(academicHtml).toContain("Vector Engine");
    expect(academicHtml).toContain("Rust, FAISS");
    expect(academicHtml).toContain("nadiarahman.dev");
  });

  it("paginates atomic blocks across pages without splitting any block", () => {
    const blocks = [
      { key: "b1", gapBeforePx: 0, node: "Header" },
      { key: "b2", gapBeforePx: 16, node: "Exp 1" },
      { key: "b3", gapBeforePx: 10, node: "Exp 2" },
      { key: "b4", gapBeforePx: 10, node: "Exp 3" },
    ];
    const heights = new Map<string, number>([
      ["b1", 80],
      ["b2", 140],
      ["b3", 150],
      ["b4", 120],
    ]);

    // Page budget 260px: b1 (80) + 16 + b2 (140) = 236 fits page 1; b3 (150) starts page 2; b3 (150) + 10 + b4 (120) = 280 > 260 -> b4 on page 3
    const pages = paginateBlocksByHeight(blocks, heights, 260);
    expect(pages).toHaveLength(3);
    expect(pages[0]?.map((b) => b.key)).toEqual(["b1", "b2"]);
    expect(pages[1]?.map((b) => b.key)).toEqual(["b3"]);
    expect(pages[2]?.map((b) => b.key)).toEqual(["b4"]);
  });
});
