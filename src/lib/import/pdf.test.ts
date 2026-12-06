import { chromium } from "playwright";
import { describe, expect, it } from "vitest";
import {
  PDF_MAX_BYTES,
  ensurePdfJsNodeGlobals,
  extractPdfText,
  pickNameHintFromFirstPage,
  reconstructPageLines,
  type PositionedTextItem,
} from "./pdf";
import { parseResumeFile } from "./index";

describe("PDF layout reconstruction and extraction", () => {
  it("reads full-width header first, then left column, then right column on two-column layouts", () => {
    const items: PositionedTextItem[] = [
      // Full-width top header
      { str: "Maya Lin", x: 180, y: 780, width: 220, fontSize: 22 },
      { str: "maya.lin@example.com | Seattle, WA", x: 140, y: 755, width: 300, fontSize: 10 },
      // Left column (x around 40..220)
      { str: "EXPERIENCE", x: 40, y: 700, width: 80, fontSize: 12 },
      { str: "Senior Engineer — Orbit", x: 40, y: 680, width: 150, fontSize: 10 },
      { str: "2022 - Present", x: 40, y: 664, width: 90, fontSize: 10 },
      { str: "- Scaled pipelines by 40%.", x: 40, y: 648, width: 150, fontSize: 10 },
      { str: "- Built distributed queues.", x: 40, y: 632, width: 150, fontSize: 10 },
      { str: "- Mentored 5 engineers.", x: 40, y: 616, width: 150, fontSize: 10 },
      // Right column (x around 380..540)
      { str: "SKILLS", x: 380, y: 700, width: 60, fontSize: 12 },
      { str: "TypeScript, Go, Rust", x: 380, y: 680, width: 140, fontSize: 10 },
      { str: "PostgreSQL, Redis", x: 380, y: 664, width: 130, fontSize: 10 },
      { str: "EDUCATION", x: 380, y: 640, width: 80, fontSize: 12 },
      { str: "B.S. Computer Science", x: 380, y: 624, width: 140, fontSize: 10 },
      { str: "University of Washington", x: 380, y: 608, width: 150, fontSize: 10 },
    ];

    const { lines, allLines } = reconstructPageLines(items, 595);
    const joined = lines.join("\n");
    expect(pickNameHintFromFirstPage(allLines)).toBe("Maya Lin");

    const idxName = joined.indexOf("Maya Lin");
    const idxExp = joined.indexOf("EXPERIENCE");
    const idxMentored = joined.indexOf("Mentored 5 engineers");
    const idxSkills = joined.indexOf("SKILLS");
    expect(idxName).toBeGreaterThan(-1);
    expect(idxExp).toBeGreaterThan(idxName);
    expect(idxMentored).toBeGreaterThan(idxExp);
    expect(idxSkills).toBeGreaterThan(idxMentored);
  });

  it("keeps single-column resumes with right-aligned dates & locations intact, joins wrapped bullets, and strips page numbers", () => {
    const items: PositionedTextItem[] = [
      { str: "EXPERIENCE", x: 40, y: 740, width: 88, fontSize: 14 },
      { str: "AI", x: 40, y: 710, width: 12, fontSize: 12 },
      { str: "Engineer", x: 55, y: 710, width: 46, fontSize: 12 },
      { str: ",", x: 101, y: 710, width: 3, fontSize: 12 },
      { str: "Quanteron", x: 107, y: 710, width: 52, fontSize: 12 },
      { str: "Jul 2025 – Jun 2026", x: 451, y: 710, width: 100, fontSize: 12 },
      { str: "•", x: 58, y: 694, width: 0, fontSize: 0.7 },
      { str: "Developed Python data pipelines for 50K+ records", x: 58, y: 694, width: 350, fontSize: 11 },
      { str: "Dhaka, Bangladesh", x: 461, y: 694, width: 89, fontSize: 12 },
      { str: "with validation and immutable telemetry.", x: 58, y: 679, width: 220, fontSize: 11 },
      { str: "•", x: 58, y: 664, width: 0, fontSize: 0.7 },
      { str: "Built modular PostgreSQL workflows across", x: 58, y: 664, width: 310, fontSize: 11 },
      { str: "reproducible experiments.", x: 58, y: 649, width: 140, fontSize: 11 },
      { str: "1 / 2", x: 287, y: 24, width: 20, fontSize: 9.9 },
    ];

    const { lines } = reconstructPageLines(items, 595, 842);
    const text = lines.join("\n");
    expect(text).toContain("AI Engineer, Quanteron Jul 2025 – Jun 2026");
    expect(text).toContain("Dhaka, Bangladesh");
    expect(text).toContain(
      "• Developed Python data pipelines for 50K+ records with validation and immutable telemetry.",
    );
    expect(text).toContain(
      "• Built modular PostgreSQL workflows across reproducible experiments.",
    );
    expect(text).not.toContain("1 / 2");
  });

  it("polyfills DOMMatrix, ImageData, and Path2D cleanly when missing in Node", () => {
    const g = globalThis as unknown as Record<string, unknown>;
    const origDomMatrix = g.DOMMatrix;
    const origImageData = g.ImageData;
    const origPath2D = g.Path2D;
    try {
      delete g.DOMMatrix;
      delete g.ImageData;
      delete g.Path2D;

      ensurePdfJsNodeGlobals();
      expect(typeof g.DOMMatrix).toBe("function");
      expect(typeof g.ImageData).toBe("function");
      expect(typeof g.Path2D).toBe("function");

      const MatrixCtor = g.DOMMatrix as new (init?: number[]) => {
        a: number;
        d: number;
        e: number;
        f: number;
        translate: (x: number, y: number) => { e: number; f: number };
        scale: (sx: number, sy?: number) => { a: number; d: number };
        invertSelf: () => { a: number; d: number; e: number; f: number };
      };
      const m = new MatrixCtor();
      expect(m.translate(10, 20)).toMatchObject({ e: 10, f: 20 });
      expect(m.scale(2, 3)).toMatchObject({ a: 2, d: 3 });
      const inv = new MatrixCtor([2, 0, 0, 4, 10, 20]).invertSelf();
      expect(inv.a).toBeCloseTo(0.5);
      expect(inv.d).toBeCloseTo(0.25);
      expect(inv.e).toBeCloseTo(-5);
      expect(inv.f).toBeCloseTo(-5);
    } finally {
      if (origDomMatrix !== undefined) g.DOMMatrix = origDomMatrix;
      if (origImageData !== undefined) g.ImageData = origImageData;
      if (origPath2D !== undefined) g.Path2D = origPath2D;
    }
  });

  it("extracts text and nameHint from a real Chromium-rendered resume PDF and warns on scanned/empty/corrupt PDFs", async () => {
    const browser = await chromium.launch({ headless: true });
    let resumePdf: Uint8Array;
    let emptyPagePdf: Uint8Array;
    try {
      const page = await browser.newPage();
      await page.setContent(`
        <body style="font-family: sans-serif; padding: 32px; font-size: 11pt;">
          <h1 style="font-size: 24pt; margin: 0;">Hannah Okafor</h1>
          <p style="margin: 4px 0 16px;">Principal Product Engineer · hannah.okafor@example.com · +1 206 555 0144 · Seattle, WA</p>
          <h2 style="font-size: 13pt;">Experience</h2>
          <p><strong>Principal Engineer — Cascade Labs</strong> | 2021-05 - Present</p>
          <ul>
            <li>Architected multi-region billing API serving 2M active accounts.</li>
            <li>Cut p95 response times by 37% with PostgreSQL read replicas.</li>
          </ul>
          <h2 style="font-size: 13pt;">Education</h2>
          <p>M.S. Computer Science — Carnegie Mellon University | 2014 - 2016</p>
          <h2 style="font-size: 13pt;">Skills</h2>
          <p>TypeScript, Next.js, PostgreSQL, Kubernetes</p>
        </body>
      `);
      resumePdf = new Uint8Array(await page.pdf({ format: "A4" }));

      await page.setContent("<body style='background:white'></body>");
      emptyPagePdf = new Uint8Array(await page.pdf({ format: "A4" }));
    } finally {
      await browser.close();
    }

    const parsed = await parseResumeFile({
      sourceType: "pdf",
      bytes: resumePdf,
      fileName: "hannah-okafor.pdf",
    });
    expect(parsed.pageCount).toBe(1);
    expect(parsed.document.basics.fullName).toBe("Hannah Okafor");
    expect(parsed.document.basics.email).toBe("hannah.okafor@example.com");
    expect(parsed.document.sections.some((s) => s.type === "experience")).toBe(true);
    expect(parsed.document.sections.some((s) => s.type === "education")).toBe(true);
    expect(parsed.document.sections.some((s) => s.type === "skills")).toBe(true);

    // Scanned / no-text PDF emits PDF_NO_TEXT warning
    const scanned = await extractPdfText(emptyPagePdf);
    expect(scanned.warnings.some((w) => w.code === "PDF_NO_TEXT")).toBe(true);

    // Empty, oversized, and corrupt PDFs
    expect((await extractPdfText(new Uint8Array())).warnings[0]?.code).toBe(
      "PDF_EMPTY",
    );
    expect(
      (await extractPdfText(new Uint8Array(PDF_MAX_BYTES + 1))).warnings[0]
        ?.code,
    ).toBe("FILE_TOO_LARGE");
    expect(
      (await extractPdfText(new TextEncoder().encode("not a pdf"))).warnings[0]
        ?.code,
    ).toBe("PDF_UNREADABLE");
  }, 25_000);
});
