import { withRequestLimits } from "@/lib/security/request";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { JOB_STATUSES } from "@/lib/jobs/stats";
import {
  deleteJobRow,
  getCoverLetterRow,
  getCvVersionRow,
  getJobRow,
  getJobWithDetails,
  linkJobDocument,
  unlinkJobDocument,
  updateJobRow,
} from "@/lib/mcp/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const patchJobSchema = z.object({
  company: z.string().trim().min(1).max(160).optional(),
  role: z.string().trim().min(1).max(160).optional(),
  status: z.enum(JOB_STATUSES).optional(),
  location: z.string().trim().max(160).nullable().optional(),
  url: z
    .string()
    .trim()
    .max(2048)
    .refine(
      (val) => val === "" || /^https?:\/\/[^\s]+$/i.test(val),
      "Job URL must start with http:// or https://",
    )
    .nullable()
    .optional(),
  salaryRange: z.string().trim().max(160).nullable().optional(),
  description: z.string().max(20_000).nullable().optional(),
  notes: z.string().max(20_000).nullable().optional(),
  linkCvVersionId: z.uuid().optional(),
  linkCoverLetterId: z.uuid().optional(),
  unlinkDocumentId: z.uuid().optional(),
});

async function requireUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

async function GETHandler(
  _request: Request,
  { params }: { params: Promise<{ jobId: string }> },
): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { jobId } = await params;
  if (!z.uuid().safeParse(jobId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }
  const detailed = await getJobWithDetails(userId, jobId);
  if (!detailed) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }
  return Response.json({ job: detailed });
}

async function PATCHHandler(
  request: Request,
  { params }: { params: Promise<{ jobId: string }> },
): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { jobId } = await params;
  if (!z.uuid().safeParse(jobId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }

  const existing = await getJobRow(userId, jobId);
  if (!existing) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = patchJobSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_input", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  if (parsed.data.linkCvVersionId) {
    const owned = await getCvVersionRow(userId, parsed.data.linkCvVersionId);
    if (!owned) {
      return Response.json(
        { error: "not_found", message: "CV version not found." },
        { status: 404 },
      );
    }
  }
  if (parsed.data.linkCoverLetterId) {
    const owned = await getCoverLetterRow(userId, parsed.data.linkCoverLetterId);
    if (!owned) {
      return Response.json(
        { error: "not_found", message: "Cover letter not found." },
        { status: 404 },
      );
    }
  }

  const shouldSetAppliedAt =
    parsed.data.status !== undefined &&
    parsed.data.status !== "wishlist" &&
    existing.appliedAt === null;

  const hasFieldUpdates =
    parsed.data.company !== undefined ||
    parsed.data.role !== undefined ||
    parsed.data.status !== undefined ||
    parsed.data.location !== undefined ||
    parsed.data.url !== undefined ||
    parsed.data.salaryRange !== undefined ||
    parsed.data.description !== undefined ||
    parsed.data.notes !== undefined;

  if (hasFieldUpdates) {
    await updateJobRow(userId, jobId, {
      ...(parsed.data.company !== undefined ? { company: parsed.data.company } : {}),
      ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
      ...(parsed.data.location !== undefined
        ? { location: parsed.data.location || null }
        : {}),
      ...(parsed.data.url !== undefined ? { url: parsed.data.url || null } : {}),
      ...(parsed.data.salaryRange !== undefined
        ? { salaryRange: parsed.data.salaryRange || null }
        : {}),
      ...(parsed.data.description !== undefined
        ? { description: parsed.data.description || null }
        : {}),
      ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes || null } : {}),
      ...(shouldSetAppliedAt ? { appliedAt: new Date() } : {}),
    });
  }

  if (parsed.data.linkCvVersionId || parsed.data.linkCoverLetterId) {
    await linkJobDocument({
      jobId,
      cvVersionId: parsed.data.linkCvVersionId ?? null,
      coverLetterId: parsed.data.linkCoverLetterId ?? null,
    });
  }

  if (parsed.data.unlinkDocumentId) {
    await unlinkJobDocument(userId, jobId, parsed.data.unlinkDocumentId);
  }

  const detailed = await getJobWithDetails(userId, jobId);
  return Response.json({ job: detailed });
}

async function DELETEHandler(
  _request: Request,
  { params }: { params: Promise<{ jobId: string }> },
): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { jobId } = await params;
  if (!z.uuid().safeParse(jobId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }
  const deleted = await deleteJobRow(userId, jobId);
  if (!deleted) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }
  return Response.json({ deleted: true });
}

export const GET = withRequestLimits(GETHandler);
export const PATCH = withRequestLimits(PATCHHandler);
export const DELETE = withRequestLimits(DELETEHandler);
