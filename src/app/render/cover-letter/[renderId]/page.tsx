import { notFound } from "next/navigation";
import { CoverLetterRenderer } from "@/components/cv/cover-letter-renderer";
import { getPageDimensions } from "@/components/cv/cv-theme";
import { resolveTemplateStyle } from "@/lib/cv/templates";
import { getServerEnv } from "@/lib/env";
import { loadEphemeralCoverLetterJob } from "@/lib/pdf/cache";
import { verifyRenderToken } from "@/lib/pdf/token";

export const dynamic = "force-dynamic";

interface RenderCoverLetterPageProps {
  params: Promise<{ renderId: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
}

export default async function RenderCoverLetterPage({
  params,
  searchParams,
}: RenderCoverLetterPageProps) {
  const { renderId } = await params;
  const resolvedSearchParams = await searchParams;
  const token = Array.isArray(resolvedSearchParams.token)
    ? resolvedSearchParams.token[0]
    : resolvedSearchParams.token;

  const env = getServerEnv();
  if (!verifyRenderToken(renderId, token, env.BETTER_AUTH_SECRET)) {
    notFound();
  }

  const job = loadEphemeralCoverLetterJob(renderId);
  if (!job) {
    notFound();
  }

  const style = resolveTemplateStyle(job.templateId, job.styleOverrides);
  const dims = getPageDimensions(style.pageSize);
  const pageRule = `@page { size: ${dims.widthMm}mm ${dims.heightMm}mm; margin: ${style.marginVerticalMm}mm ${style.marginHorizontalMm}mm; }`;

  return (
    <div className="min-h-screen bg-white">
      <style>{pageRule}</style>
      <CoverLetterRenderer
        content={job.content}
        templateId={job.templateId}
        styleOverrides={job.styleOverrides}
        mode="print"
      />
    </div>
  );
}
