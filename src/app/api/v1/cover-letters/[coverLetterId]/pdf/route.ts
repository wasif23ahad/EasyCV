import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { normalizeCoverLetterContent } from "@/lib/cv/cover-letter";
import { cvStyleOverridesSchema, type CvStyleOverrides } from "@/lib/cv/schema";
import { getServerEnv } from "@/lib/env";
import { getCoverLetterRow, getMasterCvSnapshot } from "@/lib/mcp/queries";
import { renderCoverLetterPdf } from "@/lib/pdf";
import {
  checkHttpRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ coverLetterId: string }> },
): Promise<Response> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const rateDecision = checkHttpRateLimit({
    namespace: "pdf",
    key: session.user.id,
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!rateDecision.allowed) {
    return rateLimitExceededResponse(rateDecision);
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

  const env = getServerEnv();
  const rendered = await renderCoverLetterPdf({
    content,
    templateId: row.templateId,
    styleOverrides,
    userId: session.user.id,
    sourceId: row.id,
    baseUrl: env.NEXT_PUBLIC_APP_URL,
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
