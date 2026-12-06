import { describe, expect, it } from "vitest";
import type { CvDocument } from "./schema";
import {
  createVersionFromMasterDocument,
  diffCvAgainstMaster,
} from "./diff";

const master: CvDocument = {
  schemaVersion: 1,
  basics: {
    fullName: "Grace Hopper",
    headline: "Compiler Architect",
    email: "grace@example.com",
    links: [],
  },
  sections: [
    {
      id: "sec-exp",
      type: "experience",
      title: "Experience",
      entries: [
        {
          id: "m-exp-1",
          company: "Eckert-Mauchly",
          role: "Senior Mathematician",
          startDate: "1949-01",
          endDate: "1955-01",
          bullets: ["Designed the first linker and A-0 compiler."],
        },
        {
          id: "m-exp-2",
          company: "Harvard Computation Lab",
          role: "Research Fellow",
          startDate: "1944-01",
          endDate: "1948-12",
          bullets: ["Programmed Mark I electromechanical computer."],
        },
      ],
    },
  ],
};

describe("diffCvAgainstMaster and createVersionFromMasterDocument", () => {
  it("stamps sourceEntryId on every cloned entry from the Master CV", () => {
    const version = createVersionFromMasterDocument(master);
    expect(version).not.toBe(master);
    const expSection = version.sections[0];
    expect(expSection?.type).toBe("experience");
    if (expSection?.type === "experience") {
      expect(expSection.entries.map((e) => e.sourceEntryId)).toEqual([
        "m-exp-1",
        "m-exp-2",
      ]);
    }

    const diff = diffCvAgainstMaster(master, version);
    expect(diff.basicsChanges).toEqual([]);
    expect(diff.counts).toEqual({
      modified: 0,
      unchanged: 2,
      unsourced: 0,
      omitted: 0,
    });
  });

  it("identifies modified basics, modified entries, unsourced entries, and omitted Master CV entries", () => {
    const version: CvDocument = {
      schemaVersion: 1,
      basics: {
        ...master.basics,
        headline: "Principal Systems & Compiler Architect",
      },
      sections: [
        {
          id: "sec-exp",
          type: "experience",
          title: "Experience",
          entries: [
            {
              id: "v-exp-1",
              sourceEntryId: "m-exp-1",
              company: "Eckert-Mauchly",
              role: "Senior Mathematician",
              startDate: "1949-01",
              endDate: "1955-01",
              bullets: [
                "Architected the A-0 compiler and linker for business computing.",
              ],
            },
            {
              id: "v-exp-new",
              company: "Independent Advisory",
              role: "Advisor",
              startDate: "1956-01",
              bullets: ["Advised on COBOL standardization."],
            },
          ],
        },
      ],
    };

    const diff = diffCvAgainstMaster(master, version);
    expect(diff.basicsChanges).toEqual([
      {
        field: "headline",
        before: "Compiler Architect",
        after: "Principal Systems & Compiler Architect",
      },
    ]);
    expect(diff.counts).toEqual({
      modified: 1,
      unchanged: 0,
      unsourced: 1,
      omitted: 1,
    });
    expect(diff.entries[0]?.status).toBe("modified");
    expect(diff.entries[0]?.changes[0]?.field).toBe("bullets");
    expect(diff.entries[1]?.status).toBe("unsourced");
    expect(diff.omittedFromVersion[0]?.entryId).toBe("m-exp-2");
  });
});
