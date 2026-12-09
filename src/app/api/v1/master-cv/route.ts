import { withRequestLimits } from "@/lib/security/request";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { cvDocumentSchema, cvStyleOverridesSchema } from "@/lib/cv/schema";
import { getTemplateOrDefault } from "@/lib/cv/templates";
import {
  RevisionConflictError,
  deleteMasterCv,
  getMasterCvSnapshot,
  saveMasterCvDocument,
} from "@/lib/mcp/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const putMasterCvSchema = z.object({
  document: cvDocumentSchema,
  templateId: z.string().max(120).optional(),
  styleOverrides: cvStyleOverridesSchema.nullable().optional(),
  expectedRevision: z.number().int().min(0).optional(),
  mode: z.enum(["replace", "merge"]).default("replace"),
});

function parseStoredStyleOverrides(raw: Record<string, unknown> | null) {
  if (!raw) return null;
  const parsed = cvStyleOverridesSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

async function requireUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

async function GETHandler(): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const snapshot = await getMasterCvSnapshot(userId);
  return Response.json({
    id: snapshot.id,
    document: snapshot.document,
    templateId: snapshot.templateId,
    styleOverrides: parseStoredStyleOverrides(snapshot.styleConfig),
    revision: snapshot.revision,
    updatedAt: snapshot.updatedAt?.toISOString() ?? null,
  });
}

async function PUTHandler(request: Request): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = putMasterCvSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_input", issues: parsed.error.issues },
      { status: 422 },
    );
  }

  const normalizedTemplateId =
    parsed.data.templateId !== undefined
      ? getTemplateOrDefault(parsed.data.templateId).id
      : undefined;

  const normalizedStyleConfig =
    parsed.data.styleOverrides !== undefined
      ? ((parsed.data.styleOverrides as Record<string, unknown> | null) ?? null)
      : undefined;

  try {
    const saved = await saveMasterCvDocument({
      userId,
      document: parsed.data.document,
      mode: parsed.data.mode,
      expectedRevision: parsed.data.expectedRevision,
      templateId: normalizedTemplateId,
      styleConfig: normalizedStyleConfig,
    });
    return Response.json({
      id: saved.id,
      document: saved.document,
      templateId: saved.templateId,
      styleOverrides: parseStoredStyleOverrides(saved.styleConfig),
      revision: saved.revision,
      created: saved.created,
      updatedAt: saved.updatedAt?.toISOString() ?? null,
    });
  } catch (error) {
    if (error instanceof RevisionConflictError) {
      const latest = await getMasterCvSnapshot(userId);
      return Response.json(
        {
          error: "revision_conflict",
          message: error.message,
          currentRevision: latest.revision,
          document: latest.document,
          templateId: latest.templateId,
          styleOverrides: parseStoredStyleOverrides(latest.styleConfig),
        },
        { status: 409 },
      );
    }
    throw error;
  }
}

async function DELETEHandler(): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const deleted = await deleteMasterCv(userId);
  return Response.json({ deleted });
}

export const GET = withRequestLimits(GETHandler);
export const PUT = withRequestLimits(PUTHandler);
export const DELETE = withRequestLimits(DELETEHandler);
