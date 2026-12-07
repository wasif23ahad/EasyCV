import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CoverLetterContent } from "@/lib/cv/cover-letter";
import { CoverLetterRenderer } from "./cover-letter-renderer";

const sampleLetter: CoverLetterContent = {
  senderName: "Elena Vance <script>alert(1)</script>",
  senderHeadline: "Principal Backend Engineer",
  senderEmail: "elena@example.com",
  senderPhone: "+1 415 555 0133",
  senderLocation: "Seattle, WA",
  date: "2026-12-06",
  recipientName: "Jordan Lee",
  recipientTitle: "VP of Engineering",
  company: "Northstar Cloud",
  role: "Principal Systems Engineer",
  salutation: "Dear Jordan Lee,",
  body: "I reduced queue latency by **45%** across 12 services.\n\nI would love to contribute to Northstar Cloud.",
  closing: "Sincerely,",
};

describe("CoverLetterRenderer", () => {
  it("renders shared template tokens cleanly while escaping HTML and formatting inline bold", () => {
    for (const templateId of ["classic-clean", "alder-serif", "harbor-rail"]) {
      const html = renderToStaticMarkup(
        createElement(CoverLetterRenderer, {
          content: sampleLetter,
          templateId,
          mode: "print",
        }),
      );

      expect(html).toContain(`data-cover-letter-template="${templateId}"`);
      expect(html).not.toContain("<script>");
      expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
      expect(html).toContain('<strong class="font-semibold">45%</strong>');
      expect(html).toContain("Re: Application for Principal Systems Engineer");
      expect(html).toContain("Dear Jordan Lee,");
      expect(html).toContain("Northstar Cloud");
    }
  });

  it("applies bodyAlign and falls back to styleOverrides.bodyTextAlign", () => {
    const justifiedHtml = renderToStaticMarkup(
      createElement(CoverLetterRenderer, {
        content: { ...sampleLetter, bodyAlign: "justify" },
        templateId: "classic-clean",
        mode: "print",
      }),
    );
    expect(justifiedHtml).toContain('data-cv-text-align="justify"');
    expect(justifiedHtml).toContain("text-justify");

    const fallbackRightHtml = renderToStaticMarkup(
      createElement(CoverLetterRenderer, {
        content: sampleLetter,
        templateId: "classic-clean",
        styleOverrides: { bodyTextAlign: "right" },
        mode: "print",
      }),
    );
    expect(fallbackRightHtml).toContain('data-cv-text-align="right"');
    expect(fallbackRightHtml).toContain("text-right");
  });
});
