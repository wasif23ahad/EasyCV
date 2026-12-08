import { withRequestLimits } from "@/lib/security/request";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { cvStyleOverridesSchema } from "@/lib/cv/schema";
import { getMasterCvSnapshot } from "@/lib/mcp/queries";
import { renderPdf, resolveInternalRenderBaseUrl } from "@/lib/pdf";


export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function GETHandler(request: Request): Promise<Response> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }


  const snapshot = await getMasterCvSnapshot(session.user.id);
  const url = new URL(request.url);
  const templateId =
    url.searchParams.get("templateId") ?? snapshot.templateId ?? undefined;
  const download = url.searchParams.get("download") === "1";

  const parsedStyle = snapshot.styleConfig
    ? cvStyleOverridesSchema.safeParse(snapshot.styleConfig)
    : null;
  const styleOverrides = parsedStyle?.success ? parsedStyle.data : undefined;

  const rendered = await renderPdf({
    document: snapshot.document,
    templateId,
    styleOverrides,
    userId: session.user.id,
    sourceId: snapshot.id ?? undefined,
    baseUrl: resolveInternalRenderBaseUrl(request.url),
    signal: request.signal,
  });

  const nameSlug =
    snapshot.document.basics.fullName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50) || "master-cv";

  return new Response(Buffer.from(rendered.pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${nameSlug}.pdf"`,
      "Cache-Control": "private, no-cache, must-revalidate",
    },
  });
}

export const GET = withRequestLimits(GETHandler);
