import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { cvDocumentSchema } from "@/lib/cv/schema";
import {
  RevisionConflictError,
  getMasterCvSnapshot,
  saveMasterCvDocument,
} from "@/lib/mcp/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const putMasterCvSchema = z.object({
  document: cvDocumentSchema,
  expectedRevision: z.number().int().min(0).optional(),
  mode: z.enum(["replace", "merge"]).default("replace"),
});

async function requireUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

export async function GET(): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const snapshot = await getMasterCvSnapshot(userId);
  return Response.json({
    id: snapshot.id,
    document: snapshot.document,
    revision: snapshot.revision,
    updatedAt: snapshot.updatedAt?.toISOString() ?? null,
  });
}

export async function PUT(request: Request): Promise<Response> {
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
      { status: 400 },
    );
  }

  try {
    const saved = await saveMasterCvDocument({
      userId,
      document: parsed.data.document,
      mode: parsed.data.mode,
      expectedRevision: parsed.data.expectedRevision,
    });
    return Response.json({
      id: saved.id,
      document: saved.document,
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
        },
        { status: 409 },
      );
    }
    throw error;
  }
}
