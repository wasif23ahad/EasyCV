import { describe, expect, it } from "vitest";
import {
  CV_SCHEMA_VERSION,
  SECTION_TYPES,
  createEmptyCvDocument,
  cvDocumentJsonSchema,
  cvDocumentSchema,
  cvStyleOverridesSchema,
  getCvDocumentJsonSchema,
  type CvDocument,
} from "./schema";

describe("cvDocumentSchema & JSON Schema", () => {
  it("validates an empty draft CV created by createEmptyCvDocument()", () => {
    const empty = createEmptyCvDocument();
    const parsed = cvDocumentSchema.safeParse(empty);
    expect(parsed.success).toBe(true);
    expect(empty.schemaVersion).toBe(CV_SCHEMA_VERSION);
  });

  it("validates all 11 section types and preserves sourceEntryId provenance", () => {
    const doc: CvDocument = {
      schemaVersion: 1,
      basics: {
        fullName: "Nadia Chen",
        headline: "Staff Backend Engineer",
        email: "nadia@example.com",
        phone: "+1-555-0199",
        location: "Seattle, WA",
        links: [
          { label: "GitHub", url: "https://github.com/nadiachen" },
          { label: "Email", url: "mailto:nadia@example.com" },
        ],
      },
      sections: [
        {
          id: "sec-summary",
          type: "summary",
          title: "Summary",
          entries: [
            {
              id: "sum-1",
              sourceEntryId: "master-sum-1",
              content: "Backend engineer focused on distributed storage.",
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
              sourceEntryId: "master-exp-1",
              company: "Northstar Cloud",
              role: "Senior Software Engineer",
              location: "Remote",
              startDate: "2022-04",
              isCurrent: true,
              bullets: ["Cut p99 query latency by 38% across 120 shards."],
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
              sourceEntryId: "master-edu-1",
              institution: "University of Washington",
              degree: "B.S.",
              field: "Computer Science",
              startDate: "2014-09",
              endDate: "2018-06",
              gpa: "3.9",
              bullets: [],
            },
          ],
        },
        {
          id: "sec-skills",
          type: "skills",
          title: "Skills",
          entries: [
            {
              id: "sk-1",
              sourceEntryId: "master-sk-1",
              category: "Languages",
              skills: ["TypeScript", "Go", "SQL"],
            },
          ],
        },
        {
          id: "sec-proj",
          type: "projects",
          title: "Projects",
          entries: [
            {
              id: "proj-1",
              name: "RaftLite",
              technologies: ["Go"],
              url: "https://github.com/nadiachen/raftlite",
              bullets: ["Implemented leader election and log compaction."],
            },
          ],
        },
        {
          id: "sec-cert",
          type: "certifications",
          title: "Certifications",
          entries: [
            {
              id: "cert-1",
              name: "CKA",
              issuer: "CNCF",
              issueDate: "2023-05",
            },
          ],
        },
        {
          id: "sec-pub",
          type: "publications",
          title: "Publications",
          entries: [
            {
              id: "pub-1",
              title: "Deterministic Tailoring for Structured CVs",
              publisher: "ACM Queue",
              date: "2025-11",
            },
          ],
        },
        {
          id: "sec-lang",
          type: "languages",
          title: "Languages",
          entries: [
            {
              id: "lang-1",
              language: "English",
              proficiency: "native",
            },
          ],
        },
        {
          id: "sec-award",
          type: "awards",
          title: "Awards",
          entries: [
            {
              id: "aw-1",
              title: "Engineering Excellence Award",
              issuer: "Northstar Cloud",
              date: "2024",
            },
          ],
        },
        {
          id: "sec-vol",
          type: "volunteering",
          title: "Volunteering",
          entries: [
            {
              id: "vol-1",
              organization: "Code Mentor Seattle",
              role: "Volunteer Instructor",
              startDate: "2021-01",
              endDate: "2023-06",
              bullets: ["Mentored 25 career-switching developers."],
            },
          ],
        },
        {
          id: "sec-custom",
          type: "custom",
          title: "Speaking",
          entries: [
            {
              id: "cust-1",
              title: "KubeCon Lightning Talk",
              date: "2024-10",
              bullets: ["Presented zero-downtime PostgreSQL migrations."],
            },
          ],
        },
      ],
    };

    const parsed = cvDocumentSchema.parse(doc);
    expect(parsed.sections).toHaveLength(SECTION_TYPES.length);
    expect(parsed.sections[1]?.entries[0]?.sourceEntryId).toBe("master-exp-1");
  });

  it("rejects unsafe URL schemes such as javascript: and data:", () => {
    const doc = createEmptyCvDocument();
    doc.basics.links.push({
      label: "Portfolio",
      url: "javascript:alert(1)",
    });

    const parsed = cvDocumentSchema.safeParse(doc);
    expect(parsed.success).toBe(false);
  });

  it("validates style overrides and rejects non-hex accent colors", () => {
    expect(
      cvStyleOverridesSchema.safeParse({
        pageSize: "Letter",
        baseFontSizePt: 11,
        accentColor: "#2563eb",
      }).success,
    ).toBe(true);

    expect(
      cvStyleOverridesSchema.safeParse({
        accentColor: "rgb(255,0,0)",
      }).success,
    ).toBe(false);
  });

  it("exports a valid JSON Schema representation of CvDocument", () => {
    const jsonSchema = getCvDocumentJsonSchema();
    expect(jsonSchema.type).toBe("object");
    expect(jsonSchema).toEqual(cvDocumentJsonSchema);
    expect(jsonSchema.properties).toHaveProperty("schemaVersion");
    expect(jsonSchema.properties).toHaveProperty("basics");
    expect(jsonSchema.properties).toHaveProperty("sections");
  });
});
