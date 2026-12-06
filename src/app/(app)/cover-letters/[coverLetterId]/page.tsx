import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/lib/auth";
import { CoverLetterBuilder } from "@/components/cover-letters/cover-letter-builder";
import { normalizeCoverLetterContent } from "@/lib/cv/cover-letter";
import { cvStyleOverridesSchema, type CvStyleOverrides } from "@/lib/cv/schema";
import {
  getCoverLetterRow,
  getMasterCvSnapshot,
  listCvVersions,
} from "@/lib/mcp/queries";

export const dynamic = "force-dynamic";

export default async function CoverLetterDetailPage({
  params,
}: {
  params: Promise<{ coverLetterId: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  const { coverLetterId } = await params;
  if (!z.uuid().safeParse(coverLetterId).success) {
    notFound();
  }

  const [row, master, versions] = await Promise.all([
    getCoverLetterRow(session.user.id, coverLetterId),
    getMasterCvSnapshot(session.user.id),
    listCvVersions(session.user.id, 50),
  ]);
  if (!row) {
    notFound();
  }

  const content = normalizeCoverLetterContent(
    row.content,
    master.document.basics,
  );

  let styleOverrides: CvStyleOverrides | undefined;
  if (row.styleConfig) {
    const parsedStyle = cvStyleOverridesSchema.safeParse(row.styleConfig);
    if (parsedStyle.success) {
      styleOverrides = parsedStyle.data;
    }
  }

  return (
    <div className="space-y-4">
      <Link
        href="/cover-letters"
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to cover letters
      </Link>

      <CoverLetterBuilder
        coverLetterId={row.id}
        initialTitle={row.title}
        initialContent={content}
        initialTemplateId={row.templateId}
        initialStyleOverrides={styleOverrides}
        initialCvVersionId={row.cvVersionId}
        initialRevision={row.revision}
        origin={row.origin}
        masterBasics={master.document.basics}
        cvVersions={versions.map((v) => ({
          id: v.id,
          title: v.title,
          templateId: v.templateId,
        }))}
      />
    </div>
  );
}
