import { withRequestLimits } from "@/lib/security/request";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { cvDocumentSchema } from "@/lib/cv/schema";
import { getTemplateOrDefault } from "@/lib/cv/templates";
import {
  getImportJobRow,
  markImportJobApplied,
  saveMasterCvDocument,
} from "@/lib/mcp/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const confirmImportSchema = z.object({
  document: cvDocumentSchema,
  mode: z.enum(["merge", "replace"]).default("merge"),
  templateId: z.string().max(120).optional(),
  expectedRevision: z.number().int().min(0).optional(),
});

async function POSTHandler(
  request: Request,
  { params }: { params: Promise<{ importJobId: string }> },
): Promise<Response> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { importJobId } = await params;
  if (!z.uuid().safeParse(importJobId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }

  const existingJob = await getImportJobRow(session.user.id, importJobId);
  if (!existingJob) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = confirmImportSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_input", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const normalizedTemplateId = parsed.data.templateId
    ? getTemplateOrDefault(parsed.data.templateId).id
    : undefined;

  const saved = await saveMasterCvDocument({
    userId: session.user.id,
    document: parsed.data.document,
    mode: parsed.data.mode,
    templateId: normalizedTemplateId,
    expectedRevision: parsed.data.expectedRevision,
  });

  await markImportJobApplied(
    session.user.id,
    importJobId,
    parsed.data.document,
  );

  return Response.json({
    applied: true,
    mode: parsed.data.mode,
    importJobId,
    masterCv: {
      id: saved.id,
      templateId: saved.templateId,
      revision: saved.revision,
      created: saved.created,
      updatedAt: saved.updatedAt?.toISOString() ?? null,
    },
  });
}

export const POST = withRequestLimits(POSTHandler);
