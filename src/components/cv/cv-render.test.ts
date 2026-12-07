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

    // Explicit pageBreakBefore starts a new page even when ample vertical space remains
    const forced = paginateBlocksByHeight(
      [
        { key: "p1", gapBeforePx: 0, node: "A" },
        { key: "p2", gapBeforePx: 16, forcePageBreakBefore: true, node: "B" },
      ],
      new Map([
        ["p1", 60],
        ["p2", 60],
      ]),
      800,
    );
    expect(forced).toHaveLength(2);
    expect(forced[0]?.map((b) => b.key)).toEqual(["p1"]);
    expect(forced[1]?.map((b) => b.key)).toEqual(["p2"]);
  });

  it("suppresses section headings when all entries are hidden and renders Skills pills, extraDetails, and pageBreakBefore", () => {
    const html = renderToStaticMarkup(
      createElement(CvDocumentRenderer, {
        document: {
          schemaVersion: 1,
          basics: {
            ...richSampleDoc.basics,
            extraDetails: [{ label: "Visa", value: "EU Blue Card" }],
          },
          sections: [
            {
              id: "sec-hidden-all",
              type: "projects",
              title: "Hidden Projects Section",
              entries: [
                { id: "p-h1", name: "Secret Project", hidden: true, bullets: [] },
              ],
            },
            {
              id: "sec-skills-pills",
              type: "skills",
              title: "Technical Stack",
              pageBreakBefore: true,
              displayStyle: "pills",
              columns: 2,
              entries: [
                { id: "s-1", category: "AI", skills: ["LangChain", "FAISS"] },
              ],
            },
          ],
        },
        templateId: "oxford-banner",
        styleOverrides: {
          bulletStyle: "hyphen",
          headingIcons: "outline",
          dateFormat: "MM/YYYY",
        },
        mode: "print",
      }),
    );

    expect(html).toContain("Visa: EU Blue Card");
    expect(html).not.toContain("Hidden Projects Section");
    expect(html).not.toContain("Secret Project");
    expect(html).toContain('data-page-break-before="true"');
    expect(html).toContain("Technical Stack");
    expect(html).toContain("LangChain");
    expect(html).toContain("FAISS");
  });

  it("renders inline SVG contact icons for headerSeparator=icons, split date/location layout, and clickable company URLs in company-role + below subtitle modes", () => {
    const html = renderToStaticMarkup(
      createElement(CvDocumentRenderer, {
        document: {
          ...richSampleDoc,
          sections: [
            {
              id: "sec-exp",
              type: "experience",
              title: "Experience",
              entries: [
                {
                  id: "exp-link-1",
                  company: "Helios Data",
                  url: "https://helios.example.com",
                  role: "Principal Engineer",
                  location: "San Francisco, CA",
                  startDate: "2022-04",
                  isCurrent: true,
                  bullets: ["Led core storage engine."],
                },
              ],
            },
            {
              id: "sec-edu",
              type: "education",
              title: "Education",
              entries: [
                {
                  id: "edu-split-1",
                  institution: "UC Berkeley",
                  degree: "B.S.",
                  field: "Computer Science",
                  location: "Berkeley, CA",
                  startDate: "2011-09",
                  endDate: "2015-05",
                  bullets: [],
                },
              ],
            },
          ],
        },
        templateId: "classic-clean",
        styleOverrides: {
          headerSeparator: "icons",
          dateLocationPosition: "split",
          experienceOrder: "company-role",
          subtitlePlacement: "below",
        },
        mode: "print",
      }),
    );

    expect(html).toContain('data-cv-contact-icon="email"');
    expect(html).toContain('data-cv-contact-icon="phone"');
    expect(html).toContain('data-cv-contact-icon="location"');
    expect(html).toContain('data-cv-contact-icon="link"');
    expect(html).toContain('data-cv-date-layout="split"');
    expect(html).toContain('href="https://helios.example.com"');
    expect(html).toContain("Berkeley, CA");
  });

  it("renders per-entry and document-default text alignment across summaries and bullets with inline markers for center/right", () => {
    const justifiedHtml = renderToStaticMarkup(
      createElement(CvDocumentRenderer, {
        document: {
          ...richSampleDoc,
          sections: [
            {
              id: "sec-summary",
              type: "summary",
              title: "Summary",
              entries: [
                {
                  id: "sum-j",
                  content: "Justified career summary text.",
                  textAlign: "justify",
                },
              ],
            },
            {
              id: "sec-exp",
              type: "experience",
              title: "Experience",
              entries: [
                {
                  id: "exp-c",
                  company: "Helios Data",
                  role: "Principal Engineer",
                  startDate: "2022-04",
                  isCurrent: true,
                  textAlign: "center",
                  summary: "Owned distributed consensus systems.",
                  bullets: ["Reduced p99 latency by 40%."],
                },
              ],
            },
          ],
        },
        templateId: "classic-clean",
        mode: "print",
      }),
    );

    expect(justifiedHtml).toContain('data-cv-text-align="justify"');
    expect(justifiedHtml).toContain("text-justify");
    expect(justifiedHtml).toContain('data-cv-text-align="center"');
    expect(justifiedHtml).toContain("list-inside pl-0 text-center");

    const defaultRightHtml = renderToStaticMarkup(
      createElement(CvDocumentRenderer, {
        document: richSampleDoc,
        templateId: "classic-clean",
        styleOverrides: { bodyTextAlign: "right" },
        mode: "print",
      }),
    );
    expect(defaultRightHtml).toContain('data-cv-text-align="right"');
    expect(defaultRightHtml).toContain("list-inside pl-0 text-right");
  });
});
