import { withRequestLimits } from "@/lib/security/request";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import {
  coverLetterContentSchema,
  createCoverLetterFromMaster,
} from "@/lib/cv/cover-letter";
import { cvStyleOverridesSchema } from "@/lib/cv/schema";
import { getTemplateOrDefault } from "@/lib/cv/templates";
import {
  getCvVersionRow,
  getMasterCvSnapshot,
  insertCoverLetter,
  listCoverLetters,
} from "@/lib/mcp/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createCoverLetterBodySchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  templateId: z.string().max(120).optional(),
  styleOverrides: cvStyleOverridesSchema.optional(),
  cvVersionId: z.uuid().nullable().optional(),
  content: coverLetterContentSchema.partial().optional(),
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

  const rows = await listCoverLetters(userId, 50);
  return Response.json({
    coverLetters: rows.map((row) => ({
      id: row.id,
      title: row.title,
      templateId: row.templateId,
      cvVersionId: row.cvVersionId,
      origin: row.origin,
      revision: row.revision,
      content: row.content,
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
    body = {};
  }

  const parsed = createCoverLetterBodySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_input", issues: parsed.error.issues },
      { status: 422 },
    );
  }

  let linkedVersionTemplateId: string | undefined;
  if (parsed.data.cvVersionId) {
    const ownedVersion = await getCvVersionRow(userId, parsed.data.cvVersionId);
    if (!ownedVersion) {
      return Response.json(
        { error: "not_found", message: "Linked CV version not found." },
        { status: 404 },
      );
    }
    linkedVersionTemplateId = ownedVersion.templateId;
  }

  const master = await getMasterCvSnapshot(userId);
  const content = createCoverLetterFromMaster(
    master.document,
    parsed.data.content,
  );
  const templateId = getTemplateOrDefault(
    parsed.data.templateId ?? linkedVersionTemplateId,
  ).id;
  const title =
    parsed.data.title ??
    `Cover Letter (${new Date().toISOString().slice(0, 10)})`;

  const row = await insertCoverLetter({
    userId,
    title,
    templateId,
    content: content as unknown as Record<string, unknown>,
    styleConfig:
      (parsed.data.styleOverrides as Record<string, unknown> | undefined) ??
      null,
    cvVersionId: parsed.data.cvVersionId ?? null,
    origin: "user",
    clientRequestId: null,
  });

  return Response.json(
    {
      coverLetter: {
        id: row.id,
        title: row.title,
        templateId: row.templateId,
        revision: row.revision,
        origin: row.origin,
        cvVersionId: row.cvVersionId,
      },
    },
    { status: 201 },
  );
}

export const GET = withRequestLimits(GETHandler);
export const POST = withRequestLimits(POSTHandler);
