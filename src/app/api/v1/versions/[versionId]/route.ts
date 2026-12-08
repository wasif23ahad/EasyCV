import { withRequestLimits } from "@/lib/security/request";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { cvDocumentSchema, cvStyleOverridesSchema } from "@/lib/cv/schema";
import { scoreCv } from "@/lib/cv/score";
import { getTemplateOrDefault } from "@/lib/cv/templates";
import { validateCv } from "@/lib/cv/validate";
import {
  RevisionConflictError,
  deleteCvVersionRow,
  getCvVersionRow,
  getMasterCvSnapshot,
  updateCvVersionRow,
} from "@/lib/mcp/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const putVersionSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  document: cvDocumentSchema.optional(),
  templateId: z.string().max(120).optional(),
  styleOverrides: cvStyleOverridesSchema.nullable().optional(),
  expectedRevision: z.number().int().min(1).optional(),
});

async function requireUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

async function GETHandler(
  _request: Request,
  { params }: { params: Promise<{ versionId: string }> },
): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { versionId } = await params;
  if (!z.uuid().safeParse(versionId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }

  const [row, master] = await Promise.all([
    getCvVersionRow(userId, versionId),
    getMasterCvSnapshot(userId),
  ]);
  if (!row) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  return Response.json({
    version: {
      id: row.id,
      title: row.title,
      templateId: row.templateId,
      document: row.document,
      styleOverrides: row.styleConfig ?? null,
      revision: row.revision,
      origin: row.origin,
      policyVersion: row.policyVersion,
      validationWarnings: row.validationWarnings ?? [],
      scoreSnapshot: row.scoreSnapshot,
      updatedAt: row.updatedAt.toISOString(),
    },
    masterDocument: master.document,
  });
}

async function PUTHandler(
  request: Request,
  { params }: { params: Promise<{ versionId: string }> },
): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { versionId } = await params;
  if (!z.uuid().safeParse(versionId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = putVersionSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_input", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const existing = await getCvVersionRow(userId, versionId);
  if (!existing) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  const nextTemplateId = parsed.data.templateId
    ? getTemplateOrDefault(parsed.data.templateId).id
    : existing.templateId;

  let validationWarnings: unknown[] | undefined;
  let scoreSnapshot: Record<string, unknown> | undefined;
  if (parsed.data.document) {
    const master = await getMasterCvSnapshot(userId);
    const validation = validateCv(parsed.data.document, {
      masterCv: master.document,
    });
    const score = scoreCv(parsed.data.document, { templateId: nextTemplateId });
    validationWarnings = validation.warnings;
    scoreSnapshot = {
      deterministic: score,
      jobDescriptionProvided: false,
      computedAt: new Date().toISOString(),
    };
  }

  try {
    const updated = await updateCvVersionRow(
      userId,
      versionId,
      {
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.document !== undefined
          ? { document: parsed.data.document }
          : {}),
        ...(parsed.data.templateId !== undefined
          ? { templateId: nextTemplateId }
          : {}),
        ...(parsed.data.styleOverrides !== undefined
          ? {
              styleConfig:
                (parsed.data.styleOverrides as Record<string, unknown> | null) ??
                null,
            }
          : {}),
        ...(validationWarnings !== undefined ? { validationWarnings } : {}),
        ...(scoreSnapshot !== undefined ? { scoreSnapshot } : {}),
      },
      parsed.data.expectedRevision,
    );

    return Response.json({
      id: updated.id,
      title: updated.title,
      templateId: updated.templateId,
      revision: updated.revision,
      validationWarnings: updated.validationWarnings ?? [],
      scoreSnapshot: updated.scoreSnapshot,
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (error) {
    if (error instanceof RevisionConflictError) {
      const latest = await getCvVersionRow(userId, versionId);
      return Response.json(
        {
          error: "revision_conflict",
          message: error.message,
          currentRevision: latest?.revision ?? error.currentRevision,
          document: latest?.document ?? null,
        },
        { status: 409 },
      );
    }
    throw error;
  }
}

async function DELETEHandler(
  _request: Request,
  { params }: { params: Promise<{ versionId: string }> },
): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { versionId } = await params;
  if (!z.uuid().safeParse(versionId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }

  const deleted = await deleteCvVersionRow(userId, versionId);
  if (!deleted) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }
  return Response.json({ deleted: true });
}

export const GET = withRequestLimits(GETHandler);
export const PUT = withRequestLimits(PUTHandler);
export const DELETE = withRequestLimits(DELETEHandler);
