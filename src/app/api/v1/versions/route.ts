import { withRequestLimits } from "@/lib/security/request";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { createVersionFromMasterDocument } from "@/lib/cv/diff";
import { cvDocumentSchema, cvStyleOverridesSchema } from "@/lib/cv/schema";
import { scoreCv } from "@/lib/cv/score";
import { getTemplateOrDefault } from "@/lib/cv/templates";
import { validateCv } from "@/lib/cv/validate";
import {
  getCvVersionRow,
  getMasterCvSnapshot,
  insertCvVersion,
  listCvVersions,
} from "@/lib/mcp/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createVersionSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  fromMaster: z.boolean().optional(),
  duplicateFromVersionId: z.uuid().optional(),
  document: cvDocumentSchema.optional(),
  templateId: z.string().max(120).optional(),
  styleOverrides: cvStyleOverridesSchema.optional(),
  targetJobTitle: z.string().trim().max(160).optional(),
  targetCompany: z.string().trim().max(160).optional(),
});

async function requireUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

async function GETHandler(): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const rows = await listCvVersions(userId, 50);
  return Response.json({
    versions: rows.map((row) => ({
      id: row.id,
      title: row.title,
      templateId: row.templateId,
      origin: row.origin,
      revision: row.revision,
      targetJobTitle: row.targetJobTitle,
      targetCompany: row.targetCompany,
      policyVersion: row.policyVersion,
      validationWarnings: row.validationWarnings ?? [],
      scoreSnapshot: row.scoreSnapshot,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
  });
}

async function POSTHandler(request: Request): Promise<Response> {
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

  const parsed = createVersionSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_input", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const master = await getMasterCvSnapshot(userId);

  let sourceVersion: Awaited<ReturnType<typeof getCvVersionRow>> = null;
  if (parsed.data.duplicateFromVersionId) {
    sourceVersion = await getCvVersionRow(
      userId,
      parsed.data.duplicateFromVersionId,
    );
    if (!sourceVersion) {
      return Response.json(
        { error: "source_version_not_found" },
        { status: 404 },
      );
    }
  }

  const duplicatedDoc = sourceVersion
    ? cvDocumentSchema.safeParse(sourceVersion.document)
    : null;

  const isFromMaster =
    !(duplicatedDoc && duplicatedDoc.success) &&
    (parsed.data.fromMaster || !parsed.data.document);

  const document =
    duplicatedDoc && duplicatedDoc.success
      ? structuredClone(duplicatedDoc.data)
      : isFromMaster
        ? createVersionFromMasterDocument(master.document)
        : parsed.data.document!;

  const templateId = getTemplateOrDefault(
    parsed.data.templateId ??
      sourceVersion?.templateId ??
      (isFromMaster ? master.templateId : undefined),
  ).id;
  const title =
    parsed.data.title ??
    (sourceVersion
      ? `${sourceVersion.title} (Copy)`
      : `Tailored CV (${new Date().toISOString().slice(0, 10)})`);

  const styleConfig =
    (parsed.data.styleOverrides as Record<string, unknown> | undefined) ??
    sourceVersion?.styleConfig ??
    (isFromMaster ? master.styleConfig : null);

  const validation = validateCv(document, { masterCv: master.document });
  const score = scoreCv(document, { templateId });

  const inserted = await insertCvVersion({
    userId,
    title,
    document,
    templateId,
    styleConfig,
    origin: "user",
    policyVersion: validation.policyVersion,
    validationWarnings: validation.warnings,
    scoreSnapshot: {
      deterministic: score,
      jobDescriptionProvided: false,
      computedAt: new Date().toISOString(),
    },
    targetJobTitle:
      parsed.data.targetJobTitle ?? sourceVersion?.targetJobTitle ?? null,
    targetCompany:
      parsed.data.targetCompany ?? sourceVersion?.targetCompany ?? null,
    clientRequestId: null,
  });

  return Response.json(
    {
      version: {
        id: inserted.id,
        title: inserted.title,
        templateId: inserted.templateId,
        revision: inserted.revision,
        origin: inserted.origin,
      },
    },
    { status: 201 },
  );
}

export const GET = withRequestLimits(GETHandler);
export const POST = withRequestLimits(POSTHandler);
