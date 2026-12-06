import Link from "next/link";
import { headers } from "next/headers";
import {
  AlertTriangle,
  Download,
  FileText,
  FileUp,
  KeyRound,
  PenLine,
  Sparkles,
} from "lucide-react";
import { auth } from "@/lib/auth";
import {
  DeleteVersionButton,
  NewVersionFromMasterButton,
} from "@/components/dashboard/new-version-button";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  getAccountSummary,
  getMasterCvSnapshot,
  listCvVersions,
  listMcpTokens,
  listRecentAuditLogs,
} from "@/lib/mcp/queries";

export const dynamic = "force-dynamic";

function extractOverallScore(snapshot: Record<string, unknown> | null): number | null {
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
        { hasMasterCv: false, cvVersionCount: 0, coverLetterCount: 0, jobCount: 0 },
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

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Signed in as {currentSession?.user.name ?? "User"}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/import">
              <FileUp className="mr-2 h-4 w-4" />
              Import CV
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/master-cv">
              <PenLine className="mr-2 h-4 w-4" />
              Edit Master CV
            </Link>
          </Button>
          <NewVersionFromMasterButton />
          <Button variant="outline" asChild>
            <Link href="/settings/mcp">
              <KeyRound className="mr-2 h-4 w-4" />
              MCP &amp; Tokens
            </Link>
          </Button>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Master CV</CardDescription>
            <CardTitle className="text-xl">
              {summary.hasMasterCv ? "Saved" : "Not created yet"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Single source of truth for tailored versions.
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Saved CV Versions</CardDescription>
            <CardTitle className="text-xl">{summary.cvVersionCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Manual and MCP-tailored resume snapshots.
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active MCP Tokens</CardDescription>
            <CardTitle className="text-xl">{activeTokenCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Scoped bearer keys for external AI clients.
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Recent MCP Calls</CardDescription>
            <CardTitle className="text-xl">{logs.length}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Full audit trail available in MCP settings.
          </CardContent>
        </Card>
      </div>

      {/* Master CV Overview */}
      <Card data-testid="dashboard-master-cv-card">
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4 space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <PenLine className="h-4 w-4" />
              Master CV
            </CardTitle>
            <CardDescription>
              Your canonical career profile. Imported resumes save here first and
              power tailored CV versions and cover letters.
            </CardDescription>
          </div>
          {masterCv?.id ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href="/master-cv">Open editor</Link>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <a href="/api/v1/master-cv/pdf?download=1">
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  PDF
                </a>
              </Button>
            </div>
          ) : null}
        </CardHeader>
        <CardContent>
          {masterCv?.id ? (
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-base font-semibold text-foreground">
                    {masterCv.document.basics.fullName || "Untitled Master CV"}
                  </span>
                  {masterCv.document.basics.headline ? (
                    <span className="text-sm text-muted-foreground">
                      · {masterCv.document.basics.headline}
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground">
                  {[
                    masterCv.document.basics.email,
                    masterCv.document.basics.phone,
                    masterCv.document.basics.location,
                    masterCv.document.basics.links.length > 0
                      ? `${masterCv.document.basics.links.length} link${masterCv.document.basics.links.length === 1 ? "" : "s"}`
                      : null,
                    `Rev ${masterCv.revision}`,
                    masterCv.updatedAt
                      ? `Updated ${masterCv.updatedAt.toLocaleDateString()}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>

              {masterCv.document.sections.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {masterCv.document.sections.map((section) => (
                    <span
                      key={section.id}
                      className="rounded-full border bg-muted/40 px-2.5 py-0.5 text-xs text-foreground"
                    >
                      {section.title} ({section.entries.length})
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No sections added yet. Open the editor or import a resume to
                  populate sections.
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-dashed p-5 text-sm text-muted-foreground">
              <p>
                No Master CV saved yet. Import an existing PDF/DOCX resume or
                build one from scratch.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" asChild>
                  <Link href="/import">
                    <FileUp className="mr-1.5 h-3.5 w-3.5" />
                    Import Resume
                  </Link>
                </Button>
                <Button size="sm" variant="outline" asChild>
                  <Link href="/master-cv">Start from Scratch</Link>
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Saved CV versions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileText className="h-4 w-4" />
            CV Versions
          </CardTitle>
          <CardDescription>
            Open any version to inspect its rendered preview, policy warnings,
            deterministic score, or PDF export.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {versions.length === 0 ? (
            <div className="space-y-3 rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              <p>No CV versions saved yet.</p>
              <p>
                Connect your AI client via{" "}
                <Link
                  href="/settings/mcp"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  MCP &amp; Tokens
                </Link>{" "}
                to upsert your Master CV and tailor a version for a job
                description.
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {versions.map((version) => {
                const warningCount = Array.isArray(version.validationWarnings)
                  ? version.validationWarnings.length
                  : 0;
                const overallScore = extractOverallScore(version.scoreSnapshot);
                const isAi = version.origin === "ai";

                return (
                  <div
                    key={version.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/versions/${version.id}`}
                          className="font-semibold text-foreground hover:underline"
                        >
                          {version.title}
                        </Link>
                        {isAi ? (
                          <span
                            data-testid="version-origin-ai-badge"
                            className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-800"
                          >
                            <Sparkles className="h-3 w-3" />
                            Tailored via MCP
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                            Manual
                          </span>
                        )}
                        {warningCount > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                            <AlertTriangle className="h-3 w-3" />
                            {warningCount}{" "}
                            {warningCount === 1 ? "warning" : "warnings"}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {[
                          version.targetJobTitle && version.targetCompany
                            ? `${version.targetJobTitle} @ ${version.targetCompany}`
                            : version.targetCompany || version.targetJobTitle,
                          `Template: ${version.templateId}`,
                          `Rev ${version.revision}`,
                          version.policyVersion
                            ? `Policy v${version.policyVersion}`
                            : null,
                          overallScore !== null
                            ? `Score: ${overallScore}/100`
                            : null,
                          `Updated ${version.updatedAt.toLocaleDateString()}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/versions/${version.id}`}>Open editor</Link>
                      </Button>
                      <Button variant="ghost" size="sm" asChild>
                        <a
                          href={`/api/versions/${version.id}/pdf?download=1`}
                        >
                          PDF
                        </a>
                      </Button>
                      <DeleteVersionButton versionId={version.id} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
