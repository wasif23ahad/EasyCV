import Link from "next/link";
import { headers } from "next/headers";
import {
  FileUp,
  KeyRound,
  PenLine,
} from "lucide-react";
import { auth } from "@/lib/auth";
import { NewVersionFromMasterButton } from "@/components/dashboard/new-version-button";
import { ResumeThumbnailCard } from "@/components/dashboard/resume-thumbnail-card";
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
        listCvVersions(userId, 25),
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

  return (
    <div className="space-y-10">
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
            . Manage your canonical Master CV, tailored versions, and MCP
            workflows.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

      {/* Visual Resume Thumbnail Gallery */}
      <section aria-label="Resume gallery">
        <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {/* Dashed creation card */}
          <NewVersionFromMasterButton variant="tile" />

          {/* Master CV Live Thumbnail Card */}
          {masterCv?.id && masterHasContent ? (
            <ResumeThumbnailCard
              testId="dashboard-master-cv-card"
              href="/master-cv"
              pdfHref="/api/v1/master-cv/pdf?download=1"
              title={masterCv.document.basics.fullName || "Master CV"}
              subtitle={masterCv.document.basics.headline || null}
              metaLine={[
                masterCv.document.basics.email,
                `Rev ${masterCv.revision}`,
                masterCv.updatedAt
                  ? `Updated ${masterCv.updatedAt.toLocaleDateString()}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
              document={masterCv.document}
              templateId="classic-academic"
              badgeKind="master"
              sectionPills={masterCv.document.sections.map((section) => ({
                id: section.id,
                title: section.title,
                count: section.entries.length,
              }))}
            />
          ) : (
            <div
              data-testid="dashboard-master-cv-card"
              className="flex flex-col gap-3"
            >
              <div className="flex aspect-[210/297] w-full flex-col items-center justify-center gap-4 rounded-xl border border-border/90 bg-white/85 p-6 text-center shadow-xs">
                <div className="space-y-1.5">
                  <p className="text-base font-semibold text-foreground">
                    Set up your Master CV
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Import an existing PDF or DOCX resume, or start building
                    your single source of truth from scratch.
                  </p>
                </div>
                <div className="flex flex-col gap-2 w-full max-w-[190px]">
                  <Button size="sm" className="rounded-xl" asChild>
                    <Link href="/import">
                      <FileUp className="mr-1.5 size-3.5" />
                      Import Resume
                    </Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    asChild
                  >
                    <Link href="/master-cv">Start from Scratch</Link>
                  </Button>
                </div>
              </div>
              <div className="px-0.5">
                <p className="text-[15px] font-semibold text-foreground">
                  Master CV
                </p>
                <p className="text-xs text-muted-foreground">Not created yet</p>
              </div>
            </div>
          )}

          {/* Saved Tailored & Manual CV Version Thumbnail Cards */}
          {versions.map((version) => {
            const parsedDoc = cvDocumentSchema.safeParse(version.document);
            if (!parsedDoc.success) return null;

            let styleOverrides: CvStyleOverrides | undefined;
            if (version.styleConfig) {
              const parsedStyle = cvStyleOverridesSchema.safeParse(
                version.styleConfig,
              );
              if (parsedStyle.success) {
                styleOverrides = parsedStyle.data;
              }
            }

            const warningCount = Array.isArray(version.validationWarnings)
              ? version.validationWarnings.length
              : 0;
            const overallScore = extractOverallScore(version.scoreSnapshot);
            const templateName = getTemplateOrDefault(version.templateId).name;
            const targetLine =
              version.targetJobTitle && version.targetCompany
                ? `${version.targetJobTitle} @ ${version.targetCompany}`
                : version.targetCompany || version.targetJobTitle;

            return (
              <ResumeThumbnailCard
                key={version.id}
                href={`/versions/${version.id}`}
                pdfHref={`/api/versions/${version.id}/pdf?download=1`}
                title={version.title}
                subtitle={targetLine}
                metaLine={[
                  templateName,
                  `Rev ${version.revision}`,
                  `Updated ${version.updatedAt.toLocaleDateString()}`,
                ].join(" · ")}
                document={parsedDoc.data}
                templateId={version.templateId}
                styleOverrides={styleOverrides}
                badgeKind={version.origin === "ai" ? "ai" : "manual"}
                warningCount={warningCount}
                overallScore={overallScore}
                versionIdForDelete={version.id}
              />
            );
          })}
        </div>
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
