import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/lib/auth";
import {
  CvThreePaneEditor,
  type StoredValidationWarning,
} from "@/components/editor/cv-three-pane-editor";
import {
  cvDocumentSchema,
  cvStyleOverridesSchema,
  type CvStyleOverrides,
} from "@/lib/cv/schema";
import { getCvVersionRow, getMasterCvSnapshot } from "@/lib/mcp/queries";

export const dynamic = "force-dynamic";

export default async function VersionEditorPage({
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

  const [row, master] = await Promise.all([
    getCvVersionRow(session.user.id, versionId),
    getMasterCvSnapshot(session.user.id),
  ]);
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

  const warnings: StoredValidationWarning[] = Array.isArray(
    row.validationWarnings,
  )
    ? (row.validationWarnings as StoredValidationWarning[])
    : [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to dashboard
        </Link>
        {row.targetJobTitle || row.targetCompany ? (
          <span className="text-xs text-muted-foreground">
            Target:{" "}
            {[row.targetJobTitle, row.targetCompany]
              .filter(Boolean)
              .join(" @ ")}
          </span>
        ) : null}
      </div>

      <CvThreePaneEditor
        mode="version"
        versionId={row.id}
        initialTitle={row.title}
        initialDocument={parsedDoc.data}
        initialTemplateId={row.templateId}
        initialStyleOverrides={styleOverrides}
        initialRevision={row.revision}
        masterDocument={master.document}
        origin={row.origin}
        policyVersion={row.policyVersion}
        initialWarnings={warnings}
      />
    </div>
  );
}
