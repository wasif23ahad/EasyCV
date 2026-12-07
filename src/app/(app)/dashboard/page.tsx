import Link from "next/link";
import { headers } from "next/headers";
import { Compass, FileUp, KeyRound, LayoutTemplate, PenLine } from "lucide-react";
import { auth } from "@/lib/auth";
import {
  DashboardGalleryClient,
  type DashboardVersionListItem,
} from "@/components/dashboard/dashboard-gallery-client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  cvDocumentSchema,
  cvStyleOverridesSchema,
  type CvStyleOverrides,
} from "@/lib/cv/schema";
import { getTemplateOrDefault } from "@/lib/cv/templates";
import { formatDisplayDate } from "@/lib/format-date";
import {
  getAccountSummary,
  getMasterCvSnapshot,
  listCvVersions,
  listMcpTokens,
  listRecentAuditLogs,
} from "@/lib/mcp/queries";

export const dynamic = "force-dynamic";

function extractOverallScore(
  snapshot: Record<string, unknown> | null,
): number | null {
  if (!snapshot) return null;
  const det = snapshot.deterministic;
  if (det && typeof det === "object" && "overall" in det) {
    const overall = (det as { overall?: unknown }).overall;
    return typeof overall === "number" ? overall : null;
  }
  return null;
}

export default async function DashboardPage() {
  const currentSession = await auth.api.getSession({
    headers: await headers(),
  });
  const userId = currentSession?.user.id;

  const [summary, masterCv, versions, tokens, logs] = userId
    ? await Promise.all([
        getAccountSummary(userId),
        getMasterCvSnapshot(userId),
        listCvVersions(userId, 50),
        listMcpTokens(userId),
        listRecentAuditLogs(userId, 10),
      ])
    : [
        {
          hasMasterCv: false,
          cvVersionCount: 0,
          coverLetterCount: 0,
          jobCount: 0,
        },
        null,
        [],
        [],
        [],
      ];

  const activeTokenCount = tokens.filter(
    (t) =>
      !t.revokedAt &&
      (!t.expiresAt || new Date(t.expiresAt).getTime() > Date.now()),
  ).length;

  const masterHasContent = Boolean(
    masterCv?.id &&
      (masterCv.document.basics.fullName.trim().length > 0 ||
        masterCv.document.sections.length > 0),
  );

  let masterStyleOverrides: CvStyleOverrides | undefined;
  if (masterCv?.styleConfig) {
    const parsedMasterStyle = cvStyleOverridesSchema.safeParse(
      masterCv.styleConfig,
    );
    if (parsedMasterStyle.success) {
      masterStyleOverrides = parsedMasterStyle.data;
    }
  }
  const masterPreset = getTemplateOrDefault(masterCv?.templateId);

  const masterItem: DashboardVersionListItem | null =
    masterCv?.id && masterHasContent
      ? {
          id: "master-cv",
          testId: "dashboard-master-cv-card",
          href: "/master-cv",
          pdfHref: "/api/v1/master-cv/pdf?download=1",
          title: masterCv.document.basics.fullName || "Master CV",
          subtitle: masterCv.document.basics.headline || null,
          metaLine: [
            masterPreset.name,
            `Rev ${masterCv.revision}`,
            masterCv.updatedAt
              ? `Updated ${formatDisplayDate(masterCv.updatedAt)}`
              : null,
          ]
            .filter(Boolean)
            .join(" · "),
          document: masterCv.document,
          templateId: masterPreset.id,
          templateName: masterPreset.name,
          pageSize:
            masterStyleOverrides?.pageSize ??
            masterPreset.defaultStyle.pageSize,
          styleOverrides: masterStyleOverrides,
          revision: masterCv.revision,
          updatedLabel: masterCv.updatedAt
            ? formatDisplayDate(masterCv.updatedAt)
            : "—",
          badgeKind: "master",
          sectionPills: masterCv.document.sections.map((section) => ({
            id: section.id,
            title: section.title,
            count: section.entries.length,
          })),
        }
      : null;

  const versionItems: DashboardVersionListItem[] = [];
  for (const version of versions) {
    const parsedDoc = cvDocumentSchema.safeParse(version.document);
    if (!parsedDoc.success) continue;

    let styleOverrides: CvStyleOverrides | undefined;
    if (version.styleConfig) {
      const parsedStyle = cvStyleOverridesSchema.safeParse(version.styleConfig);
      if (parsedStyle.success) {
        styleOverrides = parsedStyle.data;
      }
    }

    const warningCount = Array.isArray(version.validationWarnings)
      ? version.validationWarnings.length
      : 0;
    const overallScore = extractOverallScore(version.scoreSnapshot);
    const preset = getTemplateOrDefault(version.templateId);
    const targetLine =
      version.targetJobTitle && version.targetCompany
        ? `${version.targetJobTitle} @ ${version.targetCompany}`
        : version.targetCompany || version.targetJobTitle;

    versionItems.push({
      id: version.id,
      href: `/versions/${version.id}`,
      pdfHref: `/api/versions/${version.id}/pdf?download=1`,
      title: version.title,
      subtitle: targetLine,
      metaLine: [
        preset.name,
        `Rev ${version.revision}`,
        `Updated ${formatDisplayDate(version.updatedAt)}`,
      ].join(" · "),
      document: parsedDoc.data,
      templateId: version.templateId,
      templateName: preset.name,
      pageSize: styleOverrides?.pageSize ?? preset.defaultStyle.pageSize,
      revision: version.revision,
      updatedLabel: formatDisplayDate(version.updatedAt),
      styleOverrides,
      badgeKind: version.origin === "ai" ? "ai" : "manual",
      warningCount,
      overallScore,
      versionIdForDelete: version.id,
    });
  }

  return (
    <div className="space-y-9">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Dashboard
          </h2>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            My Resumes
          </h1>
          <p className="text-sm text-muted-foreground">
            Signed in as{" "}
            <span className="font-medium text-foreground">
              {currentSession?.user.name ?? "User"}
            </span>
            . Unlimited free tailored versions backed by your canonical Master
            CV and MCP.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" className="rounded-xl bg-white/80" asChild>
            <Link href="/templates">
              <LayoutTemplate className="mr-2 size-4" />
              Templates
            </Link>
          </Button>
          <Button variant="outline" className="rounded-xl bg-white/80" asChild>
            <Link href="/onboarding">
              <Compass className="mr-2 size-4" />
              Guided Setup
            </Link>
          </Button>
          <Button variant="outline" className="rounded-xl bg-white/80" asChild>
            <Link href="/import">
              <FileUp className="mr-2 size-4" />
              Import CV
            </Link>
          </Button>
          <Button variant="outline" className="rounded-xl bg-white/80" asChild>
            <Link href="/master-cv">
              <PenLine className="mr-2 size-4" />
              Edit Master CV
            </Link>
          </Button>
          <Button variant="outline" className="rounded-xl bg-white/80" asChild>
            <Link href="/settings/mcp">
              <KeyRound className="mr-2 size-4" />
              MCP &amp; Tokens
            </Link>
          </Button>
        </div>
      </div>

      {/* Visual Resume Thumbnail Gallery & List Table */}
      <section aria-label="Resume gallery">
        <DashboardGalleryClient
          masterItem={masterItem}
          versions={versionItems}
        />
      </section>

      {/* Compact Workspace Summary Strip */}
      <section aria-label="Workspace overview" className="space-y-3 pt-2">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="rounded-2xl border-border/80 bg-white/85 shadow-xs">
            <CardHeader className="pb-2">
              <CardDescription>Master CV</CardDescription>
              <CardTitle className="text-xl">
                {summary.hasMasterCv ? "Saved" : "Not created yet"}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Canonical career profile powering versions &amp; cover letters.
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-border/80 bg-white/85 shadow-xs">
            <CardHeader className="pb-2">
              <CardDescription>Saved CV Versions</CardDescription>
              <CardTitle className="text-xl">{summary.cvVersionCount}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Manual and MCP-tailored resume snapshots.
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-border/80 bg-white/85 shadow-xs">
            <CardHeader className="pb-2">
              <CardDescription>Active MCP Tokens</CardDescription>
              <CardTitle className="text-xl">{activeTokenCount}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Scoped bearer keys for external AI clients.
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-border/80 bg-white/85 shadow-xs">
            <CardHeader className="pb-2">
              <CardDescription>Recent MCP Calls</CardDescription>
              <CardTitle className="text-xl">{logs.length}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Full audit trail available in{" "}
              <Link
                href="/settings/mcp"
                className="font-medium text-foreground underline underline-offset-4"
              >
                MCP &amp; Tokens
              </Link>
              .
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
