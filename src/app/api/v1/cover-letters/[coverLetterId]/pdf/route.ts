import { withRequestLimits } from "@/lib/security/request";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { normalizeCoverLetterContent } from "@/lib/cv/cover-letter";
import { cvStyleOverridesSchema, type CvStyleOverrides } from "@/lib/cv/schema";
import { getCoverLetterRow, getMasterCvSnapshot } from "@/lib/mcp/queries";
import {
  renderCoverLetterPdf,
  resolveInternalRenderBaseUrl,
} from "@/lib/pdf";


export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function GETHandler(
  request: Request,
  { params }: { params: Promise<{ coverLetterId: string }> },
): Promise<Response> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }


  const { coverLetterId } = await params;
  if (!z.uuid().safeParse(coverLetterId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }

  const [row, master] = await Promise.all([
    getCoverLetterRow(session.user.id, coverLetterId),
    getMasterCvSnapshot(session.user.id),
  ]);
  if (!row) {
    return Response.json({ error: "not_found" }, { status: 404 });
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

  const rendered = await renderCoverLetterPdf({
    content,
    templateId: row.templateId,
    styleOverrides,
    userId: session.user.id,
    sourceId: row.id,
    baseUrl: resolveInternalRenderBaseUrl(request.url),
    signal: request.signal,
  });

  const download = new URL(request.url).searchParams.get("download") === "1";
  const safeFileBase =
    row.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "cover-letter";

  return new Response(Buffer.from(rendered.pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeFileBase}.pdf"`,
      "Cache-Control": "private, max-age=300",
    },
  });
}

export const GET = withRequestLimits(GETHandler);
