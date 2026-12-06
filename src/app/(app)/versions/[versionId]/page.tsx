import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { AlertTriangle, ArrowLeft, FileDown, Sparkles } from "lucide-react";
import { auth } from "@/lib/auth";
import { CvPaginatedPreview } from "@/components/cv/cv-paginated-preview";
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
import { getCvVersionRow } from "@/lib/mcp/queries";

export const dynamic = "force-dynamic";

interface StoredWarning {
  code?: string;
  path?: string;
  message?: string;
  suggestion?: string;
}

interface StoredScoreSummary {
  overall?: number;
  rubricDeterministic?: {
    keywordMatch?: number | null;
    atsCompliance?: number;
  };
  breakdown?: {
    length?: {
      wordCount?: number;
      estimatedPages?: number;
    };
  };
}

export default async function ReadOnlyVersionPage({
  params,
}: {
  params: Promise<{ versionId: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  const { versionId } = await params;
  if (!z.uuid().safeParse(versionId).success) {
    notFound();
  }

  const row = await getCvVersionRow(session.user.id, versionId);
  if (!row) {
    notFound();
  }

  const parsedDoc = cvDocumentSchema.safeParse(row.document);
  if (!parsedDoc.success) {
    notFound();
  }

  let styleOverrides: CvStyleOverrides | undefined;
  if (row.styleConfig) {
    const parsedStyle = cvStyleOverridesSchema.safeParse(row.styleConfig);
    if (parsedStyle.success) {
      styleOverrides = parsedStyle.data;
    }
  }

  const warnings: StoredWarning[] = Array.isArray(row.validationWarnings)
    ? (row.validationWarnings as StoredWarning[])
    : [];

  const deterministicScore =
    row.scoreSnapshot &&
    typeof row.scoreSnapshot === "object" &&
    "deterministic" in row.scoreSnapshot
      ? (row.scoreSnapshot.deterministic as StoredScoreSummary | undefined)
      : undefined;

  const pdfHref = `/api/versions/${row.id}/pdf`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to dashboard
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{row.title}</h1>
            {row.origin === "ai" ? (
              <span
                data-testid="version-origin-ai-badge"
                className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-800"
              >
                <Sparkles className="h-3 w-3" />
                Tailored via MCP
              </span>
            ) : (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                Manual
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {[
              row.targetJobTitle && row.targetCompany
                ? `Target: ${row.targetJobTitle} at ${row.targetCompany}`
                : row.targetCompany || row.targetJobTitle,
              `Template: ${row.templateId}`,
              `Revision ${row.revision}`,
              row.policyVersion ? `Policy v${row.policyVersion}` : null,
              `Updated ${row.updatedAt.toLocaleString()}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>

        <Button asChild>
          <a href={pdfHref} target="_blank" rel="noopener noreferrer">
            <FileDown className="mr-2 h-4 w-4" />
            View final PDF
          </a>
        </Button>
      </div>

      {/* Deterministic score summary */}
      {deterministicScore ? (
        <div className="grid gap-3 sm:grid-cols-4">
          <Card>
            <CardHeader className="py-3">
              <CardDescription className="text-xs">Overall Score</CardDescription>
              <CardTitle className="text-lg">
                {deterministicScore.overall ?? "—"}/100
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="py-3">
              <CardDescription className="text-xs">Keyword Match</CardDescription>
              <CardTitle className="text-lg">
                {deterministicScore.rubricDeterministic?.keywordMatch ?? "n/a"}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="py-3">
              <CardDescription className="text-xs">ATS Compliance</CardDescription>
              <CardTitle className="text-lg">
                {deterministicScore.rubricDeterministic?.atsCompliance ?? "—"}/100
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="py-3">
              <CardDescription className="text-xs">Length</CardDescription>
              <CardTitle className="text-lg">
                {deterministicScore.breakdown?.length?.wordCount ?? "—"} words
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
      ) : null}

      {/* Policy validation warnings */}
      {warnings.length > 0 ? (
        <Card className="border-amber-300 bg-amber-50/70">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm text-amber-950">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              Policy Warnings ({warnings.length})
            </CardTitle>
            <CardDescription className="text-xs text-amber-900">
              These non-blocking warnings were flagged by EasyCV&apos;s
              deterministic validator when this version was saved.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-xs text-amber-950">
              {warnings.map((warning, idx) => (
                <li
                  key={`${warning.code ?? "warn"}-${idx}`}
                  className="rounded border border-amber-200 bg-white/80 p-2.5"
                >
                  <div className="font-mono font-semibold">
                    {warning.code ?? "WARNING"}
                    {warning.path ? ` (${warning.path})` : ""}
                  </div>
                  {warning.message ? <p className="mt-0.5">{warning.message}</p> : null}
                  {warning.suggestion ? (
                    <p className="mt-0.5 text-amber-800">
                      Suggestion: {warning.suggestion}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {/* Read-only live paginated preview */}
      <div className="rounded-lg border bg-slate-100/80 p-6">
        <CvPaginatedPreview
          document={parsedDoc.data}
          templateId={row.templateId}
          styleOverrides={styleOverrides}
          finalPdfHref={pdfHref}
        />
      </div>
    </div>
  );
}
