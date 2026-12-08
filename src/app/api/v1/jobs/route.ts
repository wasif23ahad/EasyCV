import { withRequestLimits } from "@/lib/security/request";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import {
  JOB_STATUSES,
  computeJobTrackerStats,
} from "@/lib/jobs/stats";
import {
  getCoverLetterRow,
  getCvVersionRow,
  getJobWithDetails,
  insertJobRow,
  linkJobDocument,
  listJobsWithDetails,
} from "@/lib/mcp/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createJobSchema = z.object({
  company: z.string().trim().min(1).max(160),
  role: z.string().trim().min(1).max(160),
  status: z.enum(JOB_STATUSES).default("wishlist"),
  location: z.string().trim().max(160).optional(),
  url: z
    .string()
    .trim()
    .max(2048)
    .refine(
      (val) => val === "" || /^https?:\/\/[^\s]+$/i.test(val),
      "Job URL must start with http:// or https://",
    )
    .optional(),
  salaryRange: z.string().trim().max(160).optional(),
  description: z.string().max(20_000).optional(),
  notes: z.string().max(20_000).optional(),
  cvVersionId: z.uuid().optional(),
  coverLetterId: z.uuid().optional(),
});

async function requireUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

async function GETHandler(request: Request): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const statusParam = new URL(request.url).searchParams.get("status") ?? undefined;
  const jobs = await listJobsWithDetails(userId, { status: statusParam, limit: 200 });
  const stats = computeJobTrackerStats(jobs);
  return Response.json({ jobs, stats });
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

  const parsed = createJobSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_input", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  if (parsed.data.cvVersionId) {
    const owned = await getCvVersionRow(userId, parsed.data.cvVersionId);
    if (!owned) {
      return Response.json(
        { error: "not_found", message: "Linked CV version not found." },
        { status: 404 },
      );
    }
  }
  if (parsed.data.coverLetterId) {
    const owned = await getCoverLetterRow(userId, parsed.data.coverLetterId);
    if (!owned) {
      return Response.json(
        { error: "not_found", message: "Linked cover letter not found." },
        { status: 404 },
      );
    }
  }

  const inserted = await insertJobRow({
    userId,
    company: parsed.data.company,
    role: parsed.data.role,
    status: parsed.data.status,
    location: parsed.data.location || null,
    url: parsed.data.url || null,
    salaryRange: parsed.data.salaryRange || null,
    description: parsed.data.description || null,
    notes: parsed.data.notes || null,
    appliedAt: parsed.data.status === "wishlist" ? null : new Date(),
  });

  if (parsed.data.cvVersionId || parsed.data.coverLetterId) {
    await linkJobDocument({
      jobId: inserted.id,
      cvVersionId: parsed.data.cvVersionId ?? null,
      coverLetterId: parsed.data.coverLetterId ?? null,
    });
  }

  const detailed = await getJobWithDetails(userId, inserted.id);
  return Response.json({ job: detailed }, { status: 201 });
}

export const GET = withRequestLimits(GETHandler);
export const POST = withRequestLimits(POSTHandler);
