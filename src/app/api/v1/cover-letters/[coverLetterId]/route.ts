import { withRequestLimits } from "@/lib/security/request";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import {
  coverLetterContentSchema,
  normalizeCoverLetterContent,
} from "@/lib/cv/cover-letter";
import { cvStyleOverridesSchema } from "@/lib/cv/schema";
import { getTemplateOrDefault } from "@/lib/cv/templates";
import {
  RevisionConflictError,
  deleteCoverLetterRow,
  getCoverLetterRow,
  getCvVersionRow,
  getMasterCvSnapshot,
  updateCoverLetterRow,
} from "@/lib/mcp/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const putCoverLetterSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  templateId: z.string().max(120).optional(),
  content: coverLetterContentSchema.optional(),
  styleOverrides: cvStyleOverridesSchema.nullable().optional(),
  cvVersionId: z.uuid().nullable().optional(),
  expectedRevision: z.number().int().min(1).optional(),
});

async function requireUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

async function GETHandler(
  _request: Request,
  { params }: { params: Promise<{ coverLetterId: string }> },
): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { coverLetterId } = await params;
  if (!z.uuid().safeParse(coverLetterId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }

  const [row, master] = await Promise.all([
    getCoverLetterRow(userId, coverLetterId),
    getMasterCvSnapshot(userId),
  ]);
  if (!row) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  return Response.json({
    coverLetter: {
      id: row.id,
      title: row.title,
      templateId: row.templateId,
      content: normalizeCoverLetterContent(row.content, master.document.basics),
      styleOverrides: row.styleConfig ?? null,
      cvVersionId: row.cvVersionId,
      origin: row.origin,
      revision: row.revision,
      updatedAt: row.updatedAt.toISOString(),
    },
  });
}

async function PUTHandler(
  request: Request,
  { params }: { params: Promise<{ coverLetterId: string }> },
): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { coverLetterId } = await params;
  if (!z.uuid().safeParse(coverLetterId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = putCoverLetterSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_input", issues: parsed.error.issues },
      { status: 422 },
    );
  }

  if (parsed.data.cvVersionId) {
    const ownedVersion = await getCvVersionRow(userId, parsed.data.cvVersionId);
    if (!ownedVersion) {
      return Response.json(
        { error: "not_found", message: "Linked CV version not found." },
        { status: 404 },
      );
    }
  }

  const existing = await getCoverLetterRow(userId, coverLetterId);
  if (!existing) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  const nextTemplateId = parsed.data.templateId
    ? getTemplateOrDefault(parsed.data.templateId).id
    : undefined;

  try {
    const updated = await updateCoverLetterRow(
      userId,
      coverLetterId,
      {
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(nextTemplateId !== undefined ? { templateId: nextTemplateId } : {}),
        ...(parsed.data.content !== undefined
          ? { content: parsed.data.content as unknown as Record<string, unknown> }
          : {}),
        ...(parsed.data.styleOverrides !== undefined
          ? {
              styleConfig:
                (parsed.data.styleOverrides as Record<string, unknown> | null) ??
                null,
            }
          : {}),
        ...(parsed.data.cvVersionId !== undefined
          ? { cvVersionId: parsed.data.cvVersionId }
          : {}),
      },
      parsed.data.expectedRevision,
    );

    return Response.json({
      id: updated.id,
      title: updated.title,
      templateId: updated.templateId,
      revision: updated.revision,
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (error) {
    if (error instanceof RevisionConflictError) {
      const latest = await getCoverLetterRow(userId, coverLetterId);
      return Response.json(
        {
          error: "revision_conflict",
          message: error.message,
          currentRevision: latest?.revision ?? error.currentRevision,
          content: latest?.content ?? null,
        },
        { status: 409 },
      );
    }
    throw error;
  }
}

async function DELETEHandler(
  _request: Request,
  { params }: { params: Promise<{ coverLetterId: string }> },
): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { coverLetterId } = await params;
  if (!z.uuid().safeParse(coverLetterId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }

  const deleted = await deleteCoverLetterRow(userId, coverLetterId);
  if (!deleted) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }
  return Response.json({ deleted: true });
}

export const GET = withRequestLimits(GETHandler);
export const PUT = withRequestLimits(PUTHandler);
export const DELETE = withRequestLimits(DELETEHandler);
