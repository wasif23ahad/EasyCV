import { describe, expect, it } from "vitest";
import { cvDocumentSchema } from "@/lib/cv/schema";
import { parseResumeText } from "@/lib/import/text";

const CLASSIC_RESUME = `JANE M. DOE
Senior Data Engineer
jane.doe@example.com | +1 (415) 555-0134
San Francisco, CA
https://linkedin.com/in/janedoe · https://github.com/janedoe

PROFESSIONAL SUMMARY
Data engineer with 8 years of experience building reliable pipelines.

WORK EXPERIENCE

Senior Data Engineer
Acme Corp — San Francisco, CA
Jan 2020 – Present
• Built a lakehouse on Spark serving 40 analysts.
• Led a team of 5 engineers.

Data Engineer
Globex (Austin, TX)
06/2016 - 12/2019
- Migrated legacy ETL jobs to Airflow.

EDUCATION
B.S. in Computer Science
University of Texas, Austin
2012 – 2016
GPA: 3.8

SKILLS
Languages: Python, SQL, Scala
Tools: Spark, Airflow, dbt

LANGUAGES
English (Native)
German — B2

CERTIFICATIONS
- AWS Solutions Architect – Amazon, 2021

AWARDS
Employee of the Year 2019

INTERESTS
- Hiking
`;

function sectionOf(document: ReturnType<typeof parseResumeText>["document"], type: string) {
  return document.sections.find((section) => section.type === type);
}

describe("parseResumeText: classic resume", () => {
  const result = parseResumeText(CLASSIC_RESUME);
  const { document } = result;

  it("always returns a schema-valid document", () => {
    expect(cvDocumentSchema.safeParse(document).success).toBe(true);
  });

  it("extracts the contact block", () => {
    expect(document.basics.fullName).toBe("JANE M. DOE");
    expect(document.basics.headline).toBe("Senior Data Engineer");
    expect(document.basics.email).toBe("jane.doe@example.com");
    expect(document.basics.phone).toBe("+1 (415) 555-0134");
    expect(document.basics.location).toBe("San Francisco, CA");
    expect(document.basics.links).toEqual([
      { label: "LinkedIn", url: "https://linkedin.com/in/janedoe" },
      { label: "GitHub", url: "https://github.com/janedoe" },
    ]);
  });

  it("finds every supported section in document order", () => {
    expect(document.sections.map((section) => section.type)).toEqual([
      "summary",
      "experience",
      "education",
      "skills",
      "languages",
      "certifications",
      "awards",
    ]);
    expect(result.stats).toMatchObject({ sectionsFound: 7, entriesFound: 10 });
  });

  it("parses experience entries with roles, companies, locations and dates", () => {
    const experience = sectionOf(document, "experience");
    expect(experience?.type === "experience" && experience.entries).toHaveLength(2);
    if (experience?.type !== "experience") throw new Error("expected experience");
    expect(experience.entries[0]).toMatchObject({
      company: "Acme Corp",
      role: "Senior Data Engineer",
      location: "San Francisco, CA",
      startDate: "2020-01",
      isCurrent: true,
      bullets: [
        "Built a lakehouse on Spark serving 40 analysts.",
        "Led a team of 5 engineers.",
      ],
    });
    expect(experience.entries[1]).toMatchObject({
      company: "Globex",
      role: "Data Engineer",
      location: "Austin, TX",
      startDate: "2016-06",
      endDate: "2019-12",
      isCurrent: false,
    });
  });

  it("parses education with degree, field, institution, dates and GPA", () => {
    const education = sectionOf(document, "education");
    if (education?.type !== "education") throw new Error("expected education");
    expect(education.entries[0]).toMatchObject({
      institution: "University of Texas",
      degree: "B.S.",
      field: "Computer Science",
      startDate: "2012",
      endDate: "2016",
      gpa: "GPA: 3.8",
      location: "Austin",
      bullets: [],
    });
  });

  it("groups skills by label and splits items", () => {
    const skills = sectionOf(document, "skills");
    if (skills?.type !== "skills") throw new Error("expected skills");
    expect(skills.entries.map((group) => [group.category, group.skills])).toEqual([
      ["Languages", ["Python", "SQL", "Scala"]],
      ["Tools", ["Spark", "Airflow", "dbt"]],
    ]);
  });

  it("maps language levels and reports assumed ones", () => {
    const languages = sectionOf(document, "languages");
    if (languages?.type !== "languages") throw new Error("expected languages");
    expect(languages.entries.map((entry) => [entry.language, entry.proficiency])).toEqual([
      ["English", "native"],
      ["German", "professional"],
    ]);
    expect(result.warnings.map((warning) => warning.code)).not.toContain("LANGUAGE_LEVEL_ASSUMED");
  });

  it("parses certifications and awards with issuer and date", () => {
    const certifications = sectionOf(document, "certifications");
    const awards = sectionOf(document, "awards");
    if (certifications?.type !== "certifications" || awards?.type !== "awards") {
      throw new Error("expected certifications and awards");
    }
    expect(certifications.entries[0]).toMatchObject({
      name: "AWS Solutions Architect",
      issuer: "Amazon",
      issueDate: "2021",
    });
    expect(awards.entries[0]).toMatchObject({ title: "Employee of the Year", date: "2019" });
  });

  it("reports skipped sections and does not leak them into neighbours", () => {
    const skipped = result.warnings.find((warning) => warning.code === "SECTIONS_NOT_IMPORTED");
    expect(skipped?.message).toMatch(/interests/i);
    expect(JSON.stringify(document.sections)).not.toContain("Hiking");
  });

  it("does not raise contact warnings for a complete header", () => {
    const codes = result.warnings.map((warning) => warning.code);
    expect(codes).not.toContain("NAME_NOT_FOUND");
    expect(codes).not.toContain("EMAIL_NOT_FOUND");
    expect(codes).not.toContain("PHONE_NOT_FOUND");
  });
});

describe("parseResumeText: other layouts", () => {
  it("handles role-at-company lines with the date on the same line", () => {
    const { document } = parseResumeText(
      [
        "John Smith",
        "Software Engineer",
        "john.smith@mail.com",
        "",
        "EXPERIENCE",
        "Software Engineer at Initech | Jan 2018 – Mar 2022",
        "• Did things",
        "",
        "PROJECTS",
        "• Portfolio site — https://johnsmith.dev",
      ].join("\n"),
    );
    const experience = sectionOf(document, "experience");
    const projects = sectionOf(document, "projects");
    if (experience?.type !== "experience" || projects?.type !== "projects") {
      throw new Error("expected experience and projects");
    }
    expect(experience.entries[0]).toMatchObject({
      role: "Software Engineer",
      company: "Initech",
      startDate: "2018-01",
      endDate: "2022-03",
    });
    expect(projects.entries[0]).toMatchObject({ name: "Portfolio site — https://johnsmith.dev" });
  });

  it("puts a company-first header into the company field", () => {
    const { document } = parseResumeText(
      ["EXPERIENCE", "Globex LLC", "Data Engineer", "2019 – 2021", "• Did things"].join("\n"),
    );
    const experience = sectionOf(document, "experience");
    if (experience?.type !== "experience") throw new Error("expected experience");
    expect(experience.entries[0]).toMatchObject({ company: "Globex LLC", role: "Data Engineer" });
  });

  it("warns about missing contact details and undated experience", () => {
    const { document, warnings } = parseResumeText(
      ["EXPERIENCE", "Software Engineer", "Acme Inc.", "• Did things"].join("\n"),
    );
    const codes = warnings.map((warning) => warning.code);
    expect(codes).toContain("NAME_NOT_FOUND");
    expect(codes).toContain("EMAIL_NOT_FOUND");
    expect(codes).toContain("EXPERIENCE_WITHOUT_DATES");
    expect(document.basics.fullName).toBe("");
  });

  it("parses undated education and comma-separated languages", () => {
    const { document, warnings } = parseResumeText(
      ["EDUCATION", "Harvard University", "BSc Computer Science", "", "LANGUAGES", "English, Spanish"].join(
        "\n",
      ),
    );
    const education = sectionOf(document, "education");
    const languages = sectionOf(document, "languages");
    if (education?.type !== "education" || languages?.type !== "languages") {
      throw new Error("expected education and languages");
    }
    expect(education.entries[0]).toMatchObject({
      institution: "Harvard University",
      degree: "BSc",
      field: "Computer Science",
    });
    expect(languages.entries.map((entry) => entry.language)).toEqual(["English", "Spanish"]);
    expect(warnings.filter((warning) => warning.code === "LANGUAGE_LEVEL_ASSUMED")).toHaveLength(2);
  });

  it("prefers volunteering over experience for 'Volunteer Experience'", () => {
    const { document } = parseResumeText(
      ["Volunteer Experience", "Red Cross | Food Bank Volunteer", "2019 – Present", "• Served meals"].join("\n"),
    );
    const volunteering = sectionOf(document, "volunteering");
    if (volunteering?.type !== "volunteering") throw new Error("expected volunteering");
    expect(document.sections.some((section) => section.type === "experience")).toBe(false);
    expect(volunteering.entries[0]).toMatchObject({
      organization: "Red Cross",
      role: "Food Bank Volunteer",
      isCurrent: true,
    });
  });

  it("uses a summary written in the header when no summary heading exists", () => {
    const { document } = parseResumeText(
      [
        "Jane Doe",
        "Engineer with a decade of experience shipping data platforms for fintech and healthcare companies.",
        "jane@example.com",
        "SKILLS",
        "Python, SQL",
      ].join("\n"),
    );
    expect(sectionOf(document, "summary")?.entries[0]).toMatchObject({
      content: expect.stringContaining("decade of experience"),
    });
  });

  it("falls back to one imported block when no headings are recognized", () => {
    const { document, warnings } = parseResumeText("Just some text\nwith no headings at all.");
    const codes = warnings.map((warning) => warning.code);
    expect(codes).toContain("NO_SECTIONS_FOUND");
    expect(document.sections).toHaveLength(1);
    expect(document.sections[0]).toMatchObject({ type: "custom", title: "Imported content" });
    expect(cvDocumentSchema.safeParse(document).success).toBe(true);
  });

  it("reports empty input", () => {
    const { document, warnings } = parseResumeText("  \n\n  ");
    expect(warnings.map((warning) => warning.code)).toEqual(["NO_TEXT"]);
    expect(document.sections).toEqual([]);
  });

  it("honours a name hint when the header has no recognizable name line", () => {
    const { document } = parseResumeText("EXPERIENCE\nAcme Inc.\n2019 – 2021", { nameHint: "Ada Lovelace" });
    expect(document.basics.fullName).toBe("Ada Lovelace");
  });

  it("parses single-line contact headers with bare domain links and extended section headings", () => {
    const { document } = parseResumeText(
      [
        "Mohammad Wasif Ahad",
        "Full-Stack Software Engineer",
        "Dhaka, Bangladesh | wasif@example.com | +880 1711 000000 | github.com/wasif23ahad | linkedin.com/in/wasif",
        "",
        "Technical Skills & Tools",
        "Languages: TypeScript, Python, Go",
        "Frameworks: Next.js, React, Node.js",
        "",
        "Academic Projects",
        "EasyCV Resume Platform",
        "- Built deterministic ATS scoring and MCP server integration.",
        "",
        "Extracurricular Activities",
        "ACM Student Chapter — President | 2022 - 2024",
        "- Organized annual collegiate programming contest for 400 students.",
      ].join("\n"),
    );

    expect(document.basics.fullName).toBe("Mohammad Wasif Ahad");
    expect(document.basics.headline).toBe("Full-Stack Software Engineer");
    expect(document.basics.location).toBe("Dhaka, Bangladesh");
    expect(document.basics.email).toBe("wasif@example.com");
    expect(document.basics.phone).toBe("+880 1711 000000");
    expect(document.basics.links.map((l) => l.url)).toEqual([
      "https://github.com/wasif23ahad",
      "https://linkedin.com/in/wasif",
    ]);
    expect(sectionOf(document, "skills")?.entries).toHaveLength(2);
    expect(sectionOf(document, "projects")?.entries).toHaveLength(1);
    expect(sectionOf(document, "volunteering")?.entries).toHaveLength(1);
    expect(cvDocumentSchema.safeParse(document).success).toBe(true);
  });

  it("preserves piped headlines, Role-Company pairs, Project tech stacks, wrapped skills, and ongoing education with CGPA", () => {
    const { document, warnings } = parseResumeText(
      [
        "Mohammad Wasif Ahad",
        "AI ENGINEER | APPLIED AI | LLM & AGENTIC SYSTEMS",
        "Khilgaon, Dhaka | wasifahad300@gmail.com | +8801973116555 | linkedin.com/in/wasifahad",
        "github.com/wasif23ahad",
        "",
        "EXPERIENCE",
        "AI Engineer, EMEC Jun 2026 – Aug 2026",
        "• Processed QA/QC datasets using Python and",
        "Pandas for downstream analysis.",
        "",
        "Machine Learning Engineer - Internship, Bondstein Technologies Limited Apr 2024 – Jul 2024",
        "Dhaka, Bangladesh",
        "• Prepared and annotated image datasets.",
        "",
        "PROJECTS",
        "RAG-Based Document Pipeline | Python, LangChain, FAISS, FastAPI,",
        "• Built semantic retrieval workflows using",
        "embeddings and vector indexing.",
        "",
        "SKILLS",
        "AI Data Pipelines: Pandas, NumPy, ETL/ELT, Data",
        "Validation",
        "",
        "EDUCATION",
        "M.Sc. in Computer Science and Engineering, Brac University 2025 – present",
        "Dhaka, Bangladesh",
        "CGPA: 3.45/4.00",
      ].join("\n"),
      {
        lineLinks: {
          "rag-based document pipeline": "https://github.com/wasif23ahad/AI-CHATLOG-SUMMARIZER",
        },
      },
    );

    expect(warnings).toEqual([]);
    expect(document.basics.headline).toBe("AI ENGINEER | APPLIED AI | LLM & AGENTIC SYSTEMS");
    expect(document.basics.location).toBe("Khilgaon, Dhaka");

    const exp = sectionOf(document, "experience");
    if (exp?.type !== "experience") throw new Error("expected experience");
    expect(exp.entries).toHaveLength(2);
    expect(exp.entries[0]).toMatchObject({
      role: "AI Engineer",
      company: "EMEC",
      startDate: "2026-06",
      endDate: "2026-08",
      bullets: ["Processed QA/QC datasets using Python and Pandas for downstream analysis."],
    });
    expect(exp.entries[1]).toMatchObject({
      role: "Machine Learning Engineer - Internship",
      company: "Bondstein Technologies Limited",
      location: "Dhaka, Bangladesh",
    });

    const proj = sectionOf(document, "projects");
    if (proj?.type !== "projects") throw new Error("expected projects");
    expect(proj.entries).toHaveLength(1);
    expect(proj.entries[0]).toMatchObject({
      name: "RAG-Based Document Pipeline",
      url: "https://github.com/wasif23ahad/AI-CHATLOG-SUMMARIZER",
      technologies: ["Python", "LangChain", "FAISS", "FastAPI"],
      bullets: ["Built semantic retrieval workflows using embeddings and vector indexing."],
    });

    const skills = sectionOf(document, "skills");
    if (skills?.type !== "skills") throw new Error("expected skills");
    expect(skills.entries[0]?.skills).toEqual([
      "Pandas",
      "NumPy",
      "ETL/ELT",
      "Data Validation",
    ]);

    const edu = sectionOf(document, "education");
    if (edu?.type !== "education") throw new Error("expected education");
    expect(edu.entries[0]).toMatchObject({
      degree: "M.Sc.",
      field: "Computer Science and Engineering",
      institution: "Brac University",
      location: "Dhaka, Bangladesh",
      startDate: "2025",
      endDate: "Present",
      gpa: "CGPA: 3.45/4.00",
    });
  });
});
