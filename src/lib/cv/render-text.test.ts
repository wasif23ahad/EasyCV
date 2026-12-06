import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  parseInlineFormatting,
  renderCvToMarkdown,
  renderCvToPlainText,
  stripInlineFormatting,
} from "./render-text";
import type { CvDocument } from "./schema";

describe("render-text Markdown, plain-text, and escaping", () => {
  it("escapes HTML special characters safely", () => {
    expect(escapeHtml(`<img src=x onerror="alert('xss')"> & more`)).toBe(
      "&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt; &amp; more",
    );
  });

  it("parses valid bold, italic, and safe links while neutralizing unsafe link schemes", () => {
    const segments = parseInlineFormatting(
      "Shipped **zero-downtime** *blue/green* deploys ([Docs](https://example.com/docs)) and [bad](javascript:alert(1))",
    );

    expect(segments.some((s) => s.kind === "bold" && s.text === "zero-downtime")).toBe(true);
    expect(segments.some((s) => s.kind === "italic" && s.text === "blue/green")).toBe(true);
    expect(
      segments.some(
        (s) => s.kind === "link" && s.text === "Docs" && s.href === "https://example.com/docs",
      ),
    ).toBe(true);
    expect(segments.some((s) => s.kind === "link" && s.text === "bad")).toBe(false);

    expect(
      stripInlineFormatting("Built **fast** *typed* [APIs](https://example.com)"),
    ).toBe("Built fast typed APIs");
  });

  it("escapes HTML/Markdown injection in user text and omits hidden sections and entries", () => {
    const doc: CvDocument = {
      schemaVersion: 1,
      basics: {
        fullName: " Maya Lin <script>alert(1)</script> ",
        headline: "Principal Engineer",
        email: "maya@example.com",
        links: [{ label: "Site [Main]", url: "https://mayalin.dev" }],
      },
      sections: [
        {
          id: "sec-exp",
          type: "experience",
          title: "Experience",
          entries: [
            {
              id: "exp-visible",
              company: "Orbit Systems",
              role: "Tech Lead",
              startDate: "2023-01",
              isCurrent: true,
              bullets: [
                "Reduced p95 latency by **40%**; prevented `rm -rf` & <img> injection.",
              ],
            },
            {
              id: "exp-hidden",
              hidden: true,
              company: "Secret Corp",
              role: "Stealth",
              startDate: "2020-01",
              bullets: ["Should not appear anywhere."],
            },
          ],
        },
        {
          id: "sec-hidden",
          type: "awards",
          title: "Hidden Awards",
          visible: false,
          entries: [
            {
              id: "aw-1",
              title: "Invisible Trophy",
              issuer: "Org",
            },
          ],
        },
      ],
    };

    const md = renderCvToMarkdown(doc);
    expect(md).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(md).not.toContain("<script>");
    expect(md).toContain("**40%**");
    expect(md).toContain("\\`rm -rf\\`");
    expect(md).toContain("&lt;img&gt;");
    expect(md).not.toContain("Secret Corp");
    expect(md).not.toContain("Invisible Trophy");

    const txt = renderCvToPlainText(doc);
    expect(txt).toContain("EXPERIENCE");
    expect(txt).toContain("Tech Lead — Orbit Systems");
    expect(txt).toContain("2023-01 - Present");
    expect(txt).toContain("• Reduced p95 latency by 40%");
    expect(txt).not.toContain("Secret Corp");
    expect(txt).not.toContain("Invisible Trophy");
  });
});
