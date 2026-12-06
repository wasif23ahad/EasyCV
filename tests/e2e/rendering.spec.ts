import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { CvDocument } from "../../src/lib/cv/schema";
import { getServerEnv } from "../../src/lib/env";
import {
  closeSharedChromiumBrowser,
  deleteEphemeralRenderJob,
  inspectPdf,
  renderPdf,
  saveEphemeralRenderJob,
  signRenderToken,
} from "../../src/lib/pdf";

const onePageSampleCv: CvDocument = {
  schemaVersion: 1,
  basics: {
    fullName: "Clara Reyes",
    headline: "Senior Platform Engineer",
    email: "clara.reyes@example.com",
    phone: "+1 415 555 0148",
    location: "Seattle, WA",
    links: [
      { label: "GitHub", url: "https://github.com/clarareyes" },
      { label: "LinkedIn", url: "https://linkedin.com/in/clarareyes" },
    ],
  },
  sections: [
    {
      id: "sec-summary",
      type: "summary",
      title: "Summary",
      entries: [
        {
          id: "sum-1",
          content:
            "Platform engineer with **8 years** building high-availability Kubernetes and observability infrastructure.",
        },
      ],
    },
    {
      id: "sec-experience",
      type: "experience",
      title: "Experience",
      entries: [
        {
          id: "exp-1",
          company: "Vanguard Cloud",
          role: "Senior Platform Engineer",
          location: "Seattle, WA",
          startDate: "2022-04",
          isCurrent: true,
          bullets: [
            "Reduced cluster provisioning time by **62%** across 18 production regions.",
            "Designed automated canary rollback pipelines processing 40k deployments/year.",
          ],
        },
        {
          id: "exp-2",
          company: "Cascade Telemetry",
          role: "Infrastructure Engineer",
          location: "Portland, OR",
          startDate: "2019-06",
          endDate: "2022-03",
          bullets: [
            "Operated multi-tenant metrics ingestion handling 1.8M samples/sec at 99.99% uptime.",
            "Cut object storage spend by 29% via tiered compaction.",
          ],
        },
      ],
    },
    {
      id: "sec-education",
      type: "education",
      title: "Education",
      entries: [
        {
          id: "edu-1",
          institution: "Stanford University",
          degree: "B.S.",
          field: "Computer Science",
          startDate: "2015-09",
          endDate: "2019-05",
          bullets: [],
        },
      ],
    },
    {
      id: "sec-skills",
      type: "skills",
      title: "Technical Skills",
      entries: [
        {
          id: "sk-1",
          category: "Infrastructure",
          skills: ["Kubernetes", "Terraform", "Go", "TypeScript", "PostgreSQL"],
        },
      ],
    },
  ],
};

const twoPageSampleCv: CvDocument = {
  schemaVersion: 1,
  basics: {
    fullName: "Marcus Sterling",
    headline: "Principal Distributed Systems Engineer",
    email: "marcus.sterling@example.com",
    phone: "+1 212 555 0174",
    location: "New York, NY",
    links: [{ label: "Website", url: "https://marcussterling.dev" }],
  },
  sections: [
    {
      id: "m-summary",
      type: "summary",
      title: "Professional Summary",
      entries: [
        {
          id: "m-sum-1",
          content:
            "Principal distributed systems engineer with **12 years** leading financial ledger, consensus storage, and low-latency streaming platforms across global cloud environments.",
        },
      ],
    },
    {
      id: "m-exp",
      type: "experience",
      title: "Work Experience",
      entries: [
        {
          id: "m-exp-1",
          company: "Meridian Clearing Corp",
          role: "Principal Systems Engineer",
          location: "New York, NY",
          startDate: "2023-02",
          isCurrent: true,
          bullets: [
            "Architected deterministic double-entry settlement ledger processing 95,000 transactions per second with zero reconciliation drift.",
            "Led 14 engineers across consensus replication, disaster recovery, and cryptographic audit verification.",
            "Reduced cross-region failover recovery time objective from 4 minutes to under 6 seconds.",
            "Authored engineering-wide RFC standards for idempotent API gateways and schema evolution.",
          ],
        },
        {
          id: "m-exp-2",
          company: "Atlas Event Mesh",
          role: "Staff Infrastructure Engineer",
          location: "New York, NY",
          startDate: "2020-07",
          endDate: "2023-01",
          bullets: [
            "Built partitioned log storage engine in Rust sustaining 4.2 GB/s sustained throughput per broker node.",
            "Eliminated tail garbage-collection pauses by migrating hot-path protocol codecs to zero-copy buffers.",
            "Reduced fleet compute footprint by 34% while doubling retention guarantees for enterprise tenants.",
            "Mentored 9 senior and mid-level engineers through promotions and on-call incident simulations.",
          ],
        },
        {
          id: "m-exp-3",
          company: "Harborline Analytics",
          role: "Senior Backend Engineer",
          location: "Boston, MA",
          startDate: "2018-04",
          endDate: "2020-06",
          bullets: [
            "Designed query federation planner over PostgreSQL and columnar object storage for 600+ enterprise customers.",
            "Cut p99 dashboard query latency from 4.8s to 620ms using adaptive materialized rollups.",
            "Implemented fine-grained tenant isolation and cryptographic row-level audit logging.",
          ],
        },
        {
          id: "m-exp-4",
          company: "Cobalt Commerce",
          role: "Software Engineer II",
          location: "Boston, MA",
          startDate: "2016-06",
          endDate: "2018-03",
          bullets: [
            "Owned checkout inventory reservation service handling Black Friday peak traffic of 28k requests/sec.",
            "Migrated legacy monolith payment webhooks to outbox event workers with zero lost transactions.",
            "Introduced automated chaos fault injection into staging CI pipelines.",
          ],
        },
        {
          id: "m-exp-5",
          company: "Pinecrest Labs",
          role: "Software Engineer",
          location: "Atlanta, GA",
          startDate: "2014-06",
          endDate: "2016-05",
          bullets: [
            "Developed real-time fleet telemetry ingestion services in Go and PostgreSQL.",
            "Built automated alerting and anomaly detection rules reducing mean time to detect by 52%.",
            "Shipped customer-facing export pipelines generating regulatory compliance archives.",
          ],
        },
      ],
    },
    {
      id: "m-projects",
      type: "projects",
      title: "Selected Open Source Projects",
      entries: [
        {
          id: "m-proj-1",
          name: "RaftLite",
          role: "Creator & Maintainer",
          url: "https://github.com/example/raftlite",
          summary:
            "Deterministic simulation-tested Raft consensus library in TypeScript and Rust.",
          bullets: [
            "Adopted by 35+ open-source tools with 100% deterministic fault-injection test pass rate.",
          ],
        },
      ],
    },
    {
      id: "m-edu",
      type: "education",
      title: "Education",
      entries: [
        {
          id: "m-edu-1",
          institution: "Georgia Institute of Technology",
          degree: "B.S.",
          field: "Computer Science",
          startDate: "2010-08",
          endDate: "2014-05",
          bullets: [],
        },
      ],
    },
    {
      id: "m-skills",
      type: "skills",
      title: "Core Competencies",
      entries: [
        {
          id: "m-sk-1",
          category: "Languages & Storage",
          skills: [
            "Rust",
            "Go",
            "TypeScript",
            "PostgreSQL",
            "Raft",
            "Kafka",
            "Kubernetes",
          ],
        },
      ],
    },
  ],
};

function assertInReadingOrder(text: string, fragments: readonly string[]): void {
  let cursor = -1;
  for (const fragment of fragments) {
    const nextIdx = text.indexOf(fragment, cursor + 1);
    expect(
      nextIdx,
      `Expected "${fragment}" to appear after index ${cursor} in extracted PDF text:\n${text}`,
    ).toBeGreaterThan(cursor);
    cursor = nextIdx;
  }
}

test.describe("Milestone 3 CV rendering & PDF golden regression", () => {
  const createdCacheFiles: string[] = [];

  function trackCacheArtifact(storagePath: string): void {
    createdCacheFiles.push(storagePath);
    createdCacheFiles.push(storagePath.replace(/\.pdf$/, ".meta.json"));
  }

  test.afterAll(async () => {
    await closeSharedChromiumBrowser();
    for (const filePath of createdCacheFiles) {
      rmSync(filePath, { force: true });
    }
  });

  test("render route rejects missing, tampered, or expired tokens with 404", async ({
    request,
  }) => {
    const noTokenRes = await request.get("/render/cv/missing-job");
    expect(noTokenRes.status()).toBe(404);

    const renderId = `sec-test-${randomUUID()}`;
    const env = getServerEnv();
    saveEphemeralRenderJob({
      renderId,
      document: onePageSampleCv,
      templateId: "classic-clean",
    });

    try {
      const expiredToken = signRenderToken(
        renderId,
        env.BETTER_AUTH_SECRET,
        Date.now() - 5 * 60 * 1000,
      );
      const expiredRes = await request.get(
        `/render/cv/${renderId}?token=${encodeURIComponent(expiredToken)}`,
      );
      expect(expiredRes.status()).toBe(404);

      const tamperedRes = await request.get(
        `/render/cv/${renderId}?token=9999999999999.${"0".repeat(64)}`,
      );
      expect(tamperedRes.status()).toBe(404);
    } finally {
      deleteEphemeralRenderJob(renderId);
    }
  });

  test("golden 1-page PDF renders with exact page count, cache hit, and ATS reading order across layouts", async ({
    baseURL,
  }) => {
    expect(baseURL).toBeTruthy();

    const firstRender = await renderPdf({
      document: onePageSampleCv,
      templateId: "classic-clean",
      baseUrl: baseURL,
      bypassCache: true,
    });
    trackCacheArtifact(firstRender.storagePath);

    expect(firstRender.fromCache).toBe(false);
    expect(firstRender.pageCount).toBe(1);
    expect(
      new TextDecoder("latin1").decode(firstRender.pdfBytes.subarray(0, 7)),
    ).toBe("%PDF-1.");

    const inspection = inspectPdf(firstRender.pdfBytes);
    expect(inspection.pageCount).toBe(1);
    assertInReadingOrder(inspection.extractedText, [
      "Clara Reyes",
      "Senior Platform Engineer",
      "clara.reyes@example.com",
      "+1 415 555 0148",
      "Vanguard Cloud",
      "2022-04 - Present",
      "Cascade Telemetry",
      "2019-06 - 2022-03",
      "Stanford University",
      "Kubernetes",
    ]);

    // Second identical call hits content+template+style+rendererVersion cache
    const cachedRender = await renderPdf({
      document: onePageSampleCv,
      templateId: "classic-clean",
      baseUrl: baseURL,
    });
    expect(cachedRender.fromCache).toBe(true);
    expect(cachedRender.cacheKey).toBe(firstRender.cacheKey);
    expect(cachedRender.pageCount).toBe(1);
    expect(cachedRender.pdfBytes.byteLength).toBe(
      firstRender.pdfBytes.byteLength,
    );

    // Sidebar-left layout ("harbor-rail") also preserves candidate basics -> experience -> sidebar skills reading order
    const sidebarRender = await renderPdf({
      document: onePageSampleCv,
      templateId: "harbor-rail",
      baseUrl: baseURL,
      bypassCache: true,
    });
    trackCacheArtifact(sidebarRender.storagePath);

    expect(sidebarRender.cacheKey).not.toBe(firstRender.cacheKey);
    expect(sidebarRender.pageCount).toBe(1);
    const sidebarInspection = inspectPdf(sidebarRender.pdfBytes);
    assertInReadingOrder(sidebarInspection.extractedText, [
      "Clara Reyes",
      "clara.reyes@example.com",
      "Vanguard Cloud",
      "2022-04 - Present",
      "Kubernetes",
    ]);
  });

  test("golden 2-page PDF renders multi-page career history cleanly in reading order", async ({
    baseURL,
  }) => {
    expect(baseURL).toBeTruthy();

    const multiPageRender = await renderPdf({
      document: twoPageSampleCv,
      templateId: "alder-serif",
      baseUrl: baseURL,
      bypassCache: true,
    });
    trackCacheArtifact(multiPageRender.storagePath);

    expect(multiPageRender.pageCount).toBe(2);

    const inspection = inspectPdf(multiPageRender.pdfBytes);
    expect(inspection.pageCount).toBe(2);
    expect(inspection.pageTexts).toHaveLength(2);
    expect(inspection.pageTexts[0]).toContain("Marcus Sterling");
    expect(inspection.pageTexts[1]).toContain(
      "Georgia Institute of Technology",
    );

    assertInReadingOrder(inspection.extractedText, [
      "Marcus Sterling",
      "marcus.sterling@example.com",
      "+1 212 555 0174",
      "Meridian Clearing Corp",
      "2023-02 - Present",
      "Pinecrest Labs",
      "2014-06 - 2016-05",
      "Georgia Institute of Technology",
      "PostgreSQL",
    ]);
  });

  test("paginated live preview renders discrete page frames without splitting entries and shows View final PDF CTA", async ({
    page,
  }) => {
    const renderId = `preview-test-${randomUUID()}`;
    const env = getServerEnv();
    saveEphemeralRenderJob({
      renderId,
      document: twoPageSampleCv,
      templateId: "alder-serif",
    });

    try {
      const token = signRenderToken(renderId, env.BETTER_AUTH_SECRET);
      await page.goto(
        `/render/cv/${encodeURIComponent(renderId)}?token=${encodeURIComponent(token)}&mode=preview`,
      );

      const viewFinalPdfLink = page.getByRole("link", {
        name: "View final PDF",
      });
      await expect(viewFinalPdfLink).toBeVisible();

      const pageFrames = page.locator("[data-cv-preview-page]");
      await expect(pageFrames).toHaveCount(2);

      // Confirm every entry block lies completely inside its parent page frame
      const overflowCount = await page.evaluate(() => {
        let overflows = 0;
        const frames = document.querySelectorAll<HTMLElement>(
          "[data-cv-preview-page]",
        );
        frames.forEach((frame) => {
          const frameRect = frame.getBoundingClientRect();
          const entries =
            frame.querySelectorAll<HTMLElement>(".cv-entry-block");
          entries.forEach((entry) => {
            const rect = entry.getBoundingClientRect();
            if (
              rect.top < frameRect.top - 1 ||
              rect.bottom > frameRect.bottom + 1
            ) {
              overflows += 1;
            }
          });
        });
        return overflows;
      });

      expect(overflowCount).toBe(0);
    } finally {
      deleteEphemeralRenderJob(renderId);
    }
  });
});
