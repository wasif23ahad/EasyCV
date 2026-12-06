import { describe, expect, it } from "vitest";
import {
  coverLetterContentSchema,
  createCoverLetterFromMaster,
  normalizeCoverLetterContent,
  renderCoverLetterToMarkdown,
  renderCoverLetterToPlainText,
  splitCoverLetterParagraphs,
} from "./cover-letter";
import type { CvDocument } from "./schema";

const masterDoc: CvDocument = {
  schemaVersion: 1,
  basics: {
    fullName: "Amara Osei",
    headline: "Staff Platform Engineer",
    email: "amara.osei@example.com",
    phone: "+1 415 555 0190",
    location: "Boston, MA",
    links: [],
  },
  sections: [],
};

describe("cover-letter pure domain helpers", () => {
  it("prefills sender details from Master CV and normalizes legacy minimal MCP payloads", () => {
    const prefilled = createCoverLetterFromMaster(masterDoc, {
      company: "Beacon Cloud",
      role: "Staff Infrastructure Engineer",
      body: "First paragraph.\n\nSecond paragraph.",
    });
    expect(prefilled.senderName).toBe("Amara Osei");
    expect(prefilled.senderEmail).toBe("amara.osei@example.com");
    expect(prefilled.company).toBe("Beacon Cloud");
    expect(coverLetterContentSchema.safeParse(prefilled).success).toBe(true);

    // Minimal v1 MCP stored shape without sender fields or salutation
    const normalized = normalizeCoverLetterContent(
      {
        recipientName: "Hiring Lead",
        company: "Beacon Cloud",
        role: "Staff Infrastructure Engineer",
        body: "Paragraph one.\n\nParagraph two.",
      },
      masterDoc.basics,
    );
    expect(normalized.senderName).toBe("Amara Osei");
    expect(normalized.senderEmail).toBe("amara.osei@example.com");
    expect(normalized.salutation).toBe("Dear Hiring Lead,");
    expect(splitCoverLetterParagraphs(normalized.body)).toEqual([
      "Paragraph one.",
      "Paragraph two.",
    ]);
  });

  it("renders escaped Markdown and clean plain text", () => {
    const content = createCoverLetterFromMaster(masterDoc, {
      date: "2026-12-06",
      recipientName: "Alex <script>alert(1)</script>",
      company: "Beacon Cloud",
      role: "Staff Engineer",
      salutation: "Dear Alex,",
      body: "Reduced latency by **38%** across 6 clusters.\n\nLooking forward to connecting.",
      closing: "Best regards,",
    });

    const md = renderCoverLetterToMarkdown(content);
    expect(md).toContain("# Amara Osei");
    expect(md).not.toContain("<script>");
    expect(md).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(md).toContain("Re: Application for Staff Engineer");

    const txt = renderCoverLetterToPlainText(content);
    expect(txt).toContain("Amara Osei");
    expect(txt).toContain("Reduced latency by 38% across 6 clusters.");
    expect(txt).toContain("Best regards,");
  });
});
