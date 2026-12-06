import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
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
import {
  getCvVersionRow,
  getMasterCvSnapshot,
  listCvVersions,
} from "@/lib/mcp/queries";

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

  const [row, master, versions] = await Promise.all([
    getCvVersionRow(session.user.id, versionId),
    getMasterCvSnapshot(session.user.id),
    listCvVersions(session.user.id, 50),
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
      targetJobTitle={row.targetJobTitle}
      targetCompany={row.targetCompany}
      initialWarnings={warnings}
      allVersions={versions.map((v) => ({
        id: v.id,
        title: v.title,
        templateId: v.templateId,
      }))}
    />
  );
}
