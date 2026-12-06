import { describe, expect, it } from "vitest";
import type { CvDocument } from "@/lib/cv/schema";
import { mergeCvDocuments } from "./queries";

describe("mergeCvDocuments", () => {
  const baseDoc: CvDocument = {
    schemaVersion: 1,
    basics: {
      fullName: "Ada Lovelace",
      headline: "Analytical Engineer",
      email: "ada@example.com",
      location: "London, UK",
      links: [{ label: "Site", url: "https://ada.example.com" }],
    },
    sections: [
      {
        id: "sec-exp",
        type: "experience",
        title: "Experience",
        entries: [
          {
            id: "exp-1",
            company: "Babbage Engines",
            role: "Lead Mathematician",
            startDate: "1842-01",
            endDate: "1843-12",
            bullets: ["Authored the first published algorithm."],
          },
          {
            id: "exp-2",
            company: "Royal Society",
            role: "Research Fellow",
            startDate: "1840-01",
            endDate: "1841-12",
            bullets: ["Analyzed mechanical computation notes."],
          },
        ],
      },
    ],
  };

  it("updates matching entry ids, preserves untouched entries, appends new entries, and appends new sections", () => {
    const incoming: CvDocument = {
      schemaVersion: 1,
      basics: {
        fullName: "",
        headline: "Principal Analytical Engineer",
        email: "",
        links: [],
      },
      sections: [
        {
          id: "sec-exp-incoming",
          type: "experience",
          title: "Experience",
          entries: [
            {
              id: "exp-1",
              company: "Babbage Engines",
              role: "Principal Mathematician",
              startDate: "1842-01",
              endDate: "1843-12",
              bullets: ["Authored the first published Bernoulli algorithm."],
            },
            {
              id: "exp-3",
              company: "Analytical Labs",
              role: "Advisor",
              startDate: "1844-01",
              isCurrent: true,
              bullets: ["Advised on symbolic computation."],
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
              category: "Core",
              skills: ["Mathematics", "Algorithms"],
            },
          ],
        },
      ],
    };

    const merged = mergeCvDocuments(baseDoc, incoming);

    // Non-empty incoming basics fields update; empty incoming fields preserve base
    expect(merged.basics.fullName).toBe("Ada Lovelace");
    expect(merged.basics.headline).toBe("Principal Analytical Engineer");
    expect(merged.basics.email).toBe("ada@example.com");

    // Existing section updated in-place, untouched entry kept, new entry appended
    expect(merged.sections.map((s) => s.type)).toEqual(["experience", "skills"]);
    const expSection = merged.sections[0];
    expect(expSection?.type).toBe("experience");
    if (expSection?.type === "experience") {
      expect(expSection.entries.map((e) => e.id)).toEqual([
        "exp-1",
        "exp-2",
        "exp-3",
      ]);
      expect(expSection.entries[0]?.role).toBe("Principal Mathematician");
      expect(expSection.entries[1]?.company).toBe("Royal Society");
      expect(expSection.entries[2]?.company).toBe("Analytical Labs");
    }
  });
});
