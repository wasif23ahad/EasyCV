import { notFound } from "next/navigation";
import { CvDocumentRenderer } from "@/components/cv/cv-document-renderer";
import { CvPaginatedPreview } from "@/components/cv/cv-paginated-preview";
import { getPageDimensions } from "@/components/cv/cv-theme";
import { resolveTemplateStyle } from "@/lib/cv/templates";
import { getServerEnv } from "@/lib/env";
import { loadEphemeralRenderJob } from "@/lib/pdf/cache";
import { verifyRenderToken } from "@/lib/pdf/token";

export const dynamic = "force-dynamic";

interface RenderCvPageProps {
  params: Promise<{ renderId: string }>;
  searchParams: Promise<{
    token?: string | string[];
    mode?: string | string[];
  }>;
}

export default async function RenderCvPage({
  params,
  searchParams,
}: RenderCvPageProps) {
  const { renderId } = await params;
  const resolvedSearchParams = await searchParams;
  const token = Array.isArray(resolvedSearchParams.token)
    ? resolvedSearchParams.token[0]
    : resolvedSearchParams.token;
  const modeParam = Array.isArray(resolvedSearchParams.mode)
    ? resolvedSearchParams.mode[0]
    : resolvedSearchParams.mode;

  const env = getServerEnv();
  if (!verifyRenderToken(renderId, token, env.BETTER_AUTH_SECRET)) {
    notFound();
  }

  const job = loadEphemeralRenderJob(renderId);
  if (!job) {
    notFound();
  }

  if (modeParam === "preview") {
    return (
      <div className="min-h-screen bg-slate-100 py-8">
        <CvPaginatedPreview
          document={job.document}
          templateId={job.templateId}
          styleOverrides={job.styleOverrides}
          finalPdfHref={`/render/cv/${encodeURIComponent(renderId)}?token=${encodeURIComponent(token ?? "")}`}
        />
      </div>
    );
  }

  const style = resolveTemplateStyle(job.templateId, job.styleOverrides);
  const dims = getPageDimensions(style.pageSize);
  const pageFooterCss = style.showPageNumbers
    ? style.entryStyle === "academic"
      ? ` @bottom-center { content: counter(page) " / " counter(pages); font-size: 9pt; color: #64748b; }`
      : ` @bottom-right { content: "Page " counter(page) " of " counter(pages); font-size: 8.5pt; color: #94a3b8; }`
    : "";
  const pageRule = `@page { size: ${dims.widthMm}mm ${dims.heightMm}mm; margin: ${style.marginVerticalMm}mm ${style.marginHorizontalMm}mm;${pageFooterCss} }`;

  return (
    <div className="min-h-screen bg-white">
      <style>{pageRule}</style>
      <CvDocumentRenderer
        document={job.document}
        templateId={job.templateId}
        styleOverrides={job.styleOverrides}
        mode="print"
      />
    </div>
  );
}
