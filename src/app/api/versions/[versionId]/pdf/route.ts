import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import {
  cvDocumentSchema,
  cvStyleOverridesSchema,
  type CvStyleOverrides,
} from "@/lib/cv/schema";
import { getServerEnv } from "@/lib/env";
import { getCvVersionRow } from "@/lib/mcp/queries";
import { renderPdf } from "@/lib/pdf";
import {
  checkHttpRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ versionId: string }> },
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

  const { versionId } = await params;
  if (!z.uuid().safeParse(versionId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }

  const row = await getCvVersionRow(session.user.id, versionId);
  if (!row) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  const parsedDoc = cvDocumentSchema.safeParse(row.document);
  if (!parsedDoc.success) {
    return Response.json({ error: "invalid_document" }, { status: 500 });
  }

  let styleOverrides: CvStyleOverrides | undefined;
  if (row.styleConfig) {
    const parsedStyle = cvStyleOverridesSchema.safeParse(row.styleConfig);
    if (parsedStyle.success) {
      styleOverrides = parsedStyle.data;
    }
  }

  const env = getServerEnv();
  const rendered = await renderPdf({
    document: parsedDoc.data,
    templateId: row.templateId,
    styleOverrides,
    userId: session.user.id,
    sourceId: row.id,
    baseUrl: env.NEXT_PUBLIC_APP_URL,
  });

  const safeFileBase =
    row.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "easycv";

  const download = new URL(request.url).searchParams.get("download") === "1";

  return new Response(Buffer.from(rendered.pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeFileBase}.pdf"`,
      "Cache-Control": "private, max-age=300",
    },
  });
}
