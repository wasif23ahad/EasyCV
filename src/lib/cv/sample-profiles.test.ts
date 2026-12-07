import { describe, expect, it } from "vitest";
import { cvDocumentSchema } from "./schema";
import {
  SAMPLE_PROFILES,
  createGuidedStarterDocument,
  getSampleProfile,
} from "./sample-profiles";

describe("sample CV profiles and guided starter builder", () => {
  it("validates all 5 clean-room sample profiles against cvDocumentSchema", () => {
    expect(SAMPLE_PROFILES).toHaveLength(5);
    for (const profile of SAMPLE_PROFILES) {
      const parsed = cvDocumentSchema.safeParse(profile.document);
      expect(parsed.success, `Profile ${profile.id} failed Zod validation`).toBe(
        true,
      );
      expect(profile.document.basics.fullName.length).toBeGreaterThan(3);
      expect(profile.document.sections.length).toBeGreaterThanOrEqual(7);

      // Ensure every sample persona has balanced main & secondary column content for full 1-page previews
      const sectionTypes = new Set(profile.document.sections.map((s) => s.type));
      expect(sectionTypes.has("experience")).toBe(true);
      expect(sectionTypes.has("skills")).toBe(true);
      expect(sectionTypes.has("education")).toBe(true);
      const secondaryTypes = [
        "skills",
        "education",
        "certifications",
        "awards",
        "languages",
      ].filter((t) => sectionTypes.has(t as never));
      expect(secondaryTypes.length).toBeGreaterThanOrEqual(4);
    }
  });

  it("creates valid tailored starter documents for every track", () => {
    const academicDoc = createGuidedStarterDocument(
      {
        resumeTrack: "academic",
        field: "research-academia",
        country: "eu-dach",
        experienceLevel: "mid",
        layoutPreference: "ats-first",
        highlights: ["publications", "languages"],
      },
      { fullName: "Ada Lovelace", email: "ada@example.edu" },
    );

    expect(cvDocumentSchema.safeParse(academicDoc).success).toBe(true);
    expect(academicDoc.basics.fullName).toBe("Ada Lovelace");
    expect(academicDoc.sections.map((s) => s.type)).toEqual([
      "summary",
      "education",
      "publications",
      "experience",
      "projects",
      "awards",
      "skills",
      "languages",
    ]);

    const studentDoc = createGuidedStarterDocument({
      resumeTrack: "student",
      field: "engineering-ai",
      country: "us-ca",
      experienceLevel: "entry",
      layoutPreference: "no-preference",
      highlights: ["multiple-skills", "certifications"],
    });

    expect(cvDocumentSchema.safeParse(studentDoc).success).toBe(true);
    expect(studentDoc.sections[1]?.type).toBe("education");
    expect(studentDoc.sections[2]?.type).toBe("projects");
    const skillsSec = studentDoc.sections.find((s) => s.type === "skills");
    expect(skillsSec?.entries.length).toBe(2);
    expect(studentDoc.sections.some((s) => s.type === "certifications")).toBe(
      true,
    );
  });

  it("retrieves sample profiles by id cleanly", () => {
    expect(getSampleProfile("research-academia").document.basics.fullName).toContain(
      "Henrik Lindholm",
    );
  });
});
