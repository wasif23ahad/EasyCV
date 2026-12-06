import { describe, expect, it } from "vitest";
import type { CvDocument } from "./schema";
import { findFirstPersonPronoun, validateCv } from "./validate";

function createSampleMasterCv(): CvDocument {
  return {
    schemaVersion: 1,
    basics: {
      fullName: "Elena Rostova",
      headline: "Senior Platform Engineer",
      email: "elena@example.com",
      phone: "+1-555-0100",
      location: "Austin, TX",
      links: [{ label: "GitHub", url: "https://github.com/erostova" }],
    },
    sections: [
      {
        id: "sec-exp",
        type: "experience",
        title: "Experience",
        entries: [
          {
            id: "master-exp-1",
            company: "Vanguard Data",
            role: "Software Engineer I",
            startDate: "2022-02",
            isCurrent: true,
            bullets: [
              "Reduced deployment lead time by 45% across 1,200 microservices using GitHub Actions.",
              "Cut monthly cloud spend by $18k through container right-sizing.",
            ],
          },
        ],
      },
      {
        id: "sec-edu",
        type: "education",
        title: "Education",
        entries: [
          {
            id: "master-edu-1",
            institution: "UT Austin",
            degree: "B.S. Computer Science",
            startDate: "2017-08",
            endDate: "2021-05",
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
            id: "master-sk-1",
            category: "Platform",
            skills: ["TypeScript", "Docker", "PostgreSQL", "GitHub Actions"],
          },
        ],
      },
    ],
  };
}

describe("validateCv deterministic policy and anti-fabrication checks", () => {
  it("passes a truthful tailored CV with intact sourceEntryId links and matching facts", () => {
    const master = createSampleMasterCv();
    const tailored: CvDocument = {
      ...master,
      sections: [
        {
          id: "t-exp",
          type: "experience",
          title: "Experience",
          entries: [
            {
              id: "v-exp-1",
              sourceEntryId: "master-exp-1",
              company: "Vanguard Data",
              role: "Software Engineer I",
              startDate: "2022-02",
              endDate: "Present",
              bullets: [
                "Automated CI pipelines with GitHub Actions, cutting deployment lead time by 45% across 1200 services.",
              ],
            },
          ],
        },
        {
          id: "t-edu",
          type: "education",
          title: "Education",
          entries: [
            {
              id: "v-edu-1",
              sourceEntryId: "master-edu-1",
              institution: "UT Austin",
              degree: "B.S. Computer Science",
              startDate: "2017-08",
              endDate: "2021-05",
              bullets: [],
            },
          ],
        },
        {
          id: "t-skills",
          type: "skills",
          title: "Skills",
          entries: [
            {
              id: "v-sk-1",
              sourceEntryId: "master-sk-1",
              category: "Platform",
              skills: ["TypeScript", "Docker", "PostgreSQL"],
            },
          ],
        },
      ],
    };

    const result = validateCv(tailored, { masterCv: master });
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it("returns blocking errors when sourceEntryId is missing in Master CV or employer/dates change", () => {
    const master = createSampleMasterCv();
    const tampered: CvDocument = {
      ...master,
      sections: [
        {
          id: "t-exp",
          type: "experience",
          title: "Experience",
          entries: [
            {
              id: "v-exp-1",
              sourceEntryId: "master-exp-1",
              company: "Renamed Corp",
              role: "Principal Architect",
              startDate: "2020-01",
              isCurrent: true,
              bullets: [
                "Reduced deployment lead time by 45% across 1,200 microservices.",
              ],
            },
            {
              id: "v-exp-ghost",
              sourceEntryId: "non-existent-id",
              company: "Ghost LLC",
              role: "Engineer",
              startDate: "2019-01",
              endDate: "2020-01",
              bullets: ["Built internal tooling for developer workflows."],
            },
          ],
        },
      ],
    };

    const result = validateCv(tampered, { masterCv: master });
    expect(result.valid).toBe(false);
    const errorCodes = result.errors.map((e) => e.code);
    expect(errorCodes).toContain("IMMUTABLE_FACT_CHANGED");
    expect(errorCodes).toContain("MISSING_SOURCE_ENTRY");
  });

  it("flags fabricated numbers/percentages and unsourced entries as warnings without blocking valid schema", () => {
    const master = createSampleMasterCv();
    const fabricatedMetricCv: CvDocument = {
      ...master,
      sections: [
        {
          id: "t-sum",
          type: "summary",
          title: "Summary",
          entries: [
            {
              id: "v-sum-1",
              content:
                "Platform engineer focused on reliable cloud delivery and PostgreSQL infrastructure.",
            },
          ],
        },
        {
          id: "t-exp",
          type: "experience",
          title: "Experience",
          entries: [
            {
              id: "v-exp-1",
              sourceEntryId: "master-exp-1",
              company: "Vanguard Data",
              role: "Software Engineer I",
              startDate: "2022-02",
              isCurrent: true,
              bullets: [
                "Reduced deployment lead time by 82% across 5,000 microservices using GitHub Actions.",
              ],
            },
          ],
        },
        master.sections[1]!,
        master.sections[2]!,
      ],
    };

    const result = validateCv(fabricatedMetricCv, { masterCv: master });
    expect(result.valid).toBe(true);
    const warningCodes = result.warnings.map((w) => w.code);
    expect(warningCodes).toContain("UNSOURCED_ENTRY");
    expect(warningCodes).toContain("UNVERIFIED_METRIC");
  });

  it("detects first-person pronouns, banned phrases, weak leads, and raw HTML while allowing Roman numeral titles", () => {
    expect(findFirstPersonPronoun("Software Engineer I")).toBeNull();
    expect(findFirstPersonPronoun("Delivered Phase I migration ahead of schedule")).toBeNull();
    expect(findFirstPersonPronoun("I architected the billing pipeline")).toBe("I");
    expect(findFirstPersonPronoun("Improved latency for our enterprise clients")).toBe("our");

    const master = createSampleMasterCv();
    master.sections[0] = {
      id: "sec-exp",
      type: "experience",
      title: "Experience",
      entries: [
        {
          id: "master-exp-1",
          company: "Vanguard Data",
          role: "Software Engineer I",
          startDate: "2022-02",
          isCurrent: true,
          bullets: [
            "Responsible for building <b>results-driven</b> services that I maintained for our platform.",
          ],
        },
      ],
    };

    const res = validateCv(master);
    const codes = res.warnings.map((w) => w.code);
    expect(codes).toContain("RAW_HTML_DETECTED");
    expect(codes).toContain("BANNED_PHRASE");
    expect(codes).toContain("WEAK_LEAD_PHRASE");
    expect(codes).toContain("FIRST_PERSON_PRONOUN");
  });

  it("returns INVALID_SCHEMA errors when passed malformed input", () => {
    const res = validateCv({ schemaVersion: 99 });
    expect(res.valid).toBe(false);
    expect(res.errors[0]?.code).toBe("INVALID_SCHEMA");
  });
});
