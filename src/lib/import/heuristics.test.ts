import { describe, expect, it } from "vitest";
import {
  findDateRange,
  findEmail,
  findPhone,
  findUrls,
  labelForUrl,
  looksLikePersonName,
  mapLanguageProficiency,
  matchHeading,
  parseDateToken,
  splitSkillList,
  stripBulletMarker,
} from "@/lib/import/heuristics";

describe("import heuristics: headings", () => {
  it("recognizes common section headings regardless of case and decoration", () => {
    expect(matchHeading("WORK EXPERIENCE")?.type).toBe("experience");
    expect(matchHeading("Professional Experience:")?.type).toBe("experience");
    expect(matchHeading("Education & Training")?.type).toBe("education");
    expect(matchHeading("Technical Skills")?.type).toBe("skills");
    expect(matchHeading("Skills & Competencies")?.type).toBe("skills");
    expect(matchHeading("Projects")?.type).toBe("projects");
    expect(matchHeading("Certifications & Licenses")?.type).toBe("certifications");
    expect(matchHeading("Publications")?.type).toBe("publications");
    expect(matchHeading("LANGUAGES")?.type).toBe("languages");
    expect(matchHeading("Honors & Awards")?.type).toBe("awards");
    expect(matchHeading("Volunteer Experience")?.type).toBe("volunteering");
    expect(matchHeading("Summary")?.type).toBe("summary");
    expect(matchHeading("Interests")?.type).toBe("ignored");
    expect(matchHeading("References")?.type).toBe("ignored");
  });

  it("does not mistake sentences, bullets or dated lines for headings", () => {
    expect(matchHeading("Experienced engineer with a background in education technology")).toBeNull();
    expect(matchHeading("Built the 2020 experience for mobile users")).toBeNull();
    expect(matchHeading("Experience")).not.toBeNull();
    expect(matchHeading("A very long line that goes on and on and mentions experience in it")).toBeNull();
  });
});

describe("import heuristics: dates", () => {
  it("parses date tokens into YYYY-MM", () => {
    expect(parseDateToken("Jan 2020")).toBe("2020-01");
    expect(parseDateToken("September 2019")).toBe("2019-09");
    expect(parseDateToken("Sept. 2019")).toBe("2019-09");
    expect(parseDateToken("03/2018")).toBe("2018-03");
    expect(parseDateToken("2017")).toBe("2017");
    expect(parseDateToken("13/2018")).toBeNull();
    expect(parseDateToken("Present")).toBeNull();
  });

  it("finds date ranges with different separators and open ends", () => {
    expect(findDateRange("Jan 2020 – Present")).toMatchObject({
      start: "2020-01",
      end: "",
      isCurrent: true,
    });
    expect(findDateRange("06/2016 - 12/2019")).toMatchObject({
      start: "2016-06",
      end: "2019-12",
      isCurrent: false,
    });
    expect(findDateRange("2018 to Current")).toMatchObject({ start: "2018", isCurrent: true });
    expect(findDateRange("Senior Engineer, Jan 2020 — Mar 2022")).toMatchObject({
      start: "2020-01",
      end: "2022-03",
    });
    expect(findDateRange("Increased revenue by 30%")).toBeNull();
    expect(findDateRange("")).toBeNull();
  });
});

describe("import heuristics: contact details", () => {
  it("finds emails and phone numbers", () => {
    expect(findEmail("Reach me at jane.doe+work@example.co.uk.")).toBe("jane.doe+work@example.co.uk");
    expect(findEmail("no address here")).toBeNull();
    expect(findPhone("+1 (415) 555-0134")).toBe("+1 (415) 555-0134");
    expect(findPhone("+49 30 1234 5678")).toBe("+49 30 1234 5678");
    expect(findPhone("Built 12 dashboards in 2020")).toBeNull();
    expect(findPhone("jane@example.com")).toBeNull();
  });

  it("finds URLs and labels profile links", () => {
    expect(findUrls("https://linkedin.com/in/janedoe · github.com/janedoe")).toEqual([
      "https://linkedin.com/in/janedoe",
      "https://github.com/janedoe",
    ]);
    expect(findUrls("See https://jane.dev.")).toEqual(["https://jane.dev"]);
    expect(labelForUrl("https://www.linkedin.com/in/janedoe")).toBe("LinkedIn");
    expect(labelForUrl("https://github.com/janedoe")).toBe("GitHub");
    expect(labelForUrl("https://jane.dev")).toBe("jane.dev");
  });

  it("recognizes person names but not sentences or contact lines", () => {
    expect(looksLikePersonName("Jane M. Doe")).toBe(true);
    expect(looksLikePersonName("JANE DOE")).toBe(true);
    expect(looksLikePersonName("Senior Data Engineer with 8 years of experience")).toBe(false);
    expect(looksLikePersonName("jane.doe@example.com")).toBe(false);
    expect(looksLikePersonName("San Francisco, CA")).toBe(false);
  });
});

describe("import heuristics: lists and levels", () => {
  it("strips bullet markers", () => {
    expect(stripBulletMarker("• Built pipelines")).toEqual({ text: "Built pipelines", bullet: true });
    expect(stripBulletMarker("- Built pipelines")).toEqual({ text: "Built pipelines", bullet: true });
    expect(stripBulletMarker("3. Led a team")).toEqual({ text: "Led a team", bullet: true });
    expect(stripBulletMarker("-3 years of C++")).toEqual({ text: "-3 years of C++", bullet: false });
    expect(stripBulletMarker("Built pipelines")).toEqual({ text: "Built pipelines", bullet: false });
  });

  it("splits skill lists on common separators", () => {
    expect(splitSkillList("Python, SQL; Scala | Spark")).toEqual(["Python", "SQL", "Scala", "Spark"]);
    expect(splitSkillList("Node.js")).toEqual(["Node.js"]);
    expect(splitSkillList(" , ; ")).toEqual([]);
  });

  it("maps proficiency wording to schema levels", () => {
    expect(mapLanguageProficiency("Native speaker")).toBe("native");
    expect(mapLanguageProficiency("C2")).toBe("fluent");
    expect(mapLanguageProficiency("B2")).toBe("professional");
    expect(mapLanguageProficiency("Conversational")).toBe("conversational");
    expect(mapLanguageProficiency("Beginner")).toBe("elementary");
    expect(mapLanguageProficiency("German")).toBeNull();
  });
});
